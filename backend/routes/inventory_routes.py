import math
import logging
from typing import Dict, Any, List
from flask import Blueprint, request, jsonify, g
from services.supabase_client import get_supabase_admin_client
from middleware.auth import require_auth, require_admin, require_role

logger = logging.getLogger(__name__)

inventory_bp = Blueprint("inventory", __name__)


# ==============================================================================
# HELPER: ATOMIC INVENTORY UPDATE
# ==============================================================================
def execute_inventory_change(
    product_id: int,
    quantity_change: int,
    transaction_type: str,
    reason: str = None,
    performed_by: str = None
) -> Dict[str, Any]:
    """
    Executes an atomic inventory change via Supabase RPC `update_inventory`,
    or falls back to direct database table operations.
    """
    admin_client = get_supabase_admin_client()

    # Attempt Supabase RPC first
    try:
        rpc_res = admin_client.rpc(
            "update_inventory",
            {
                "p_product_id": product_id,
                "p_quantity_change": quantity_change,
                "p_transaction_type": transaction_type,
                "p_reason": reason or f"Inventory {transaction_type} adjustment",
                "p_performed_by": performed_by
            }
        ).execute()

        if rpc_res.data:
            # Fetch updated inventory details
            inv_res = admin_client.table("inventory").select("*, products(*)").eq("product_id", product_id).single().execute()
            return {
                "inventory": inv_res.data if inv_res else None,
                "transaction": rpc_res.data
            }
    except Exception as rpc_err:
        logger.warning("RPC update_inventory execution fallback: %s", str(rpc_err))

    # Python-level atomic fallback
    inv_res = admin_client.table("inventory").select("*").eq("product_id", product_id).execute()
    if not inv_res.data:
        # Create inventory row if missing
        init_payload = {"product_id": product_id, "quantity": 0, "low_stock_threshold": 10, "reorder_point": 5}
        inv_res = admin_client.table("inventory").insert(init_payload).execute()

    inv_record = inv_res.data[0]
    current_qty = inv_record.get("quantity", 0)

    if transaction_type == "in":
        actual_change = abs(quantity_change)
        new_qty = current_qty + actual_change
    elif transaction_type == "out":
        actual_change = -abs(quantity_change)
        new_qty = current_qty - abs(quantity_change)
    elif transaction_type == "adjustment":
        actual_change = quantity_change
        new_qty = current_qty + quantity_change
    else:
        raise ValueError(f"Invalid transaction type: {transaction_type}")

    if new_qty < 0:
        raise ValueError(f"Insufficient stock: current stock is {current_qty}, deduction would result in negative stock ({new_qty}).")

    # Update inventory table
    update_data = {
        "quantity": new_qty,
        "updated_at": "now()"
    }
    if transaction_type == "in":
        update_data["last_restocked_at"] = "now()"

    updated_inv = admin_client.table("inventory").update(update_data).eq("product_id", product_id).execute()

    # Log in audit table
    tx_data = {
        "product_id": product_id,
        "transaction_type": transaction_type,
        "quantity_change": actual_change,
        "previous_quantity": current_qty,
        "new_quantity": new_qty,
        "reason": reason or "Inventory adjustment",
        "performed_by": performed_by
    }
    tx_res = admin_client.table("inventory_transactions").insert(tx_data).execute()

    return {
        "inventory": updated_inv.data[0] if updated_inv.data else update_data,
        "transaction": tx_res.data[0] if tx_res.data else tx_data
    }


# ==============================================================================
# INVENTORY ENDPOINTS
# ==============================================================================

@inventory_bp.route("", methods=["GET"])
@require_auth
def get_inventory():
    """
    GET /api/inventory
    Fetches all inventory items with joined product and category details.
    Supports filtering by search query, category, stock status, warehouse location,
    and sorting with pagination.
    """
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 20))))
        search = request.args.get("search", "").strip()
        category_id = request.args.get("category_id", "").strip()
        status = request.args.get("status", "all").strip().lower()  # all, in_stock, low_stock, out_of_stock
        warehouse_location = request.args.get("warehouse_location", "").strip()
        sort_by = request.args.get("sort_by", "inventory_updated_at").strip().lower()
        sort_order = request.args.get("sort_order", "desc").strip().lower()

        admin_client = get_supabase_admin_client()

        # Try querying from inventory_with_products view first
        try:
            query = admin_client.table("inventory_with_products").select("*", count="exact")

            if search:
                query = query.or_(f"product_name.ilike.%{search}%,sku.ilike.%{search}%,warehouse_location.ilike.%{search}%")

            if category_id:
                query = query.eq("category_id", int(category_id))

            if status in ["in_stock", "low_stock", "out_of_stock"]:
                query = query.eq("stock_status", status)

            if warehouse_location:
                query = query.ilike("warehouse_location", f"%{warehouse_location}%")

            # Sorting
            allowed_sorts = {
                "quantity": "quantity",
                "product_name": "product_name",
                "price": "price",
                "sku": "sku",
                "total_retail_value": "total_retail_value",
                "last_restocked_at": "last_restocked_at",
                "inventory_updated_at": "inventory_updated_at"
            }
            sort_column = allowed_sorts.get(sort_by, "inventory_updated_at")
            is_desc = (sort_order == "desc")

            start = (page - 1) * per_page
            end = start + per_page - 1

            query = query.order(sort_column, desc=is_desc).range(start, end)
            res = query.execute()

            items = res.data or []
            total = res.count if res.count is not None else len(items)
            total_pages = math.ceil(total / per_page) if total > 0 else 1

            return jsonify({
                "success": True,
                "data": items,
                "pagination": {
                    "page": page,
                    "per_page": per_page,
                    "total": total,
                    "pages": total_pages,
                    "has_next": page < total_pages,
                    "has_prev": page > 1
                }
            }), 200

        except Exception as view_err:
            logger.warning("Querying view inventory_with_products failed, falling back to table join: %s", str(view_err))

        # Fallback table query
        fallback_query = admin_client.table("inventory").select("*, products(*, categories(*))", count="exact")
        if warehouse_location:
            fallback_query = fallback_query.ilike("warehouse_location", f"%{warehouse_location}%")

        start = (page - 1) * per_page
        end = start + per_page - 1
        res = fallback_query.order("updated_at", desc=True).range(start, end).execute()

        raw_items = res.data or []
        total = res.count if res.count is not None else len(raw_items)
        total_pages = math.ceil(total / per_page) if total > 0 else 1

        formatted = []
        for item in raw_items:
            prod = item.get("products") or {}
            cat = prod.get("categories") or {}
            qty = item.get("quantity", 0)
            threshold = item.get("low_stock_threshold", 10)
            price = float(prod.get("price", 0.0) or 0.0)
            cost = float(prod.get("cost_price", 0.0) or 0.0)

            stock_st = "in_stock"
            if qty == 0:
                stock_st = "out_of_stock"
            elif qty <= threshold:
                stock_st = "low_stock"

            formatted.append({
                "inventory_id": item.get("id"),
                "product_id": prod.get("id"),
                "product_name": prod.get("name"),
                "sku": prod.get("sku"),
                "product_description": prod.get("description"),
                "price": price,
                "cost_price": cost,
                "image_url": prod.get("image_url"),
                "barcode": prod.get("barcode"),
                "is_active": prod.get("is_active", True),
                "category_id": cat.get("id"),
                "category_name": cat.get("name"),
                "category_color": cat.get("color"),
                "category_icon": cat.get("icon"),
                "quantity": qty,
                "low_stock_threshold": threshold,
                "reorder_point": item.get("reorder_point", 5),
                "warehouse_location": item.get("warehouse_location"),
                "last_restocked_at": item.get("last_restocked_at"),
                "total_retail_value": round(qty * price, 2),
                "total_cost_value": round(qty * cost, 2),
                "stock_status": stock_st,
                "inventory_updated_at": item.get("updated_at"),
                "product_updated_at": prod.get("updated_at")
            })

        return jsonify({
            "success": True,
            "data": formatted,
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": total_pages,
                "has_next": page < total_pages,
                "has_prev": page > 1
            }
        }), 200

    except Exception as e:
        logger.exception("Failed to fetch inventory: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to retrieve inventory: {str(e)}"}), 500


@inventory_bp.route("/stats", methods=["GET"])
@require_auth
def get_inventory_statistics():
    """
    GET /api/inventory/stats
    Returns high-level inventory metrics:
    - total active products
    - total categories
    - low stock count
    - out of stock count
    - total items in stock
    - total retail inventory value
    - total cost valuation
    """
    admin_client = get_supabase_admin_client()

    # Try RPC function first
    try:
        rpc_res = admin_client.rpc("get_inventory_stats").execute()
        if rpc_res.data:
            return jsonify({
                "success": True,
                "data": rpc_res.data
            }), 200
    except Exception as rpc_err:
        logger.warning("RPC get_inventory_stats fallback: %s", str(rpc_err))

    # Python computation fallback
    try:
        # Fetch active products with categories and inventory
        res = admin_client.table("inventory").select("*, products(*)").execute()
        items = res.data or []

        cat_res = admin_client.table("categories").select("id", count="exact").execute()
        total_categories = cat_res.count if cat_res.count is not None else len(cat_res.data or [])

        total_products = 0
        low_stock_count = 0
        out_of_stock_count = 0
        total_items = 0
        total_retail_val = 0.0
        total_cost_val = 0.0

        for item in items:
            prod = item.get("products")
            if not prod or not prod.get("is_active", True):
                continue

            total_products += 1
            qty = int(item.get("quantity", 0))
            threshold = int(item.get("low_stock_threshold", 10))
            price = float(prod.get("price", 0.0) or 0.0)
            cost = float(prod.get("cost_price", 0.0) or 0.0)

            total_items += qty
            total_retail_val += (qty * price)
            total_cost_val += (qty * cost)

            if qty == 0:
                out_of_stock_count += 1
            elif qty <= threshold:
                low_stock_count += 1

        stats_data = {
            "total_products": total_products,
            "total_categories": total_categories,
            "low_stock_count": low_stock_count,
            "out_of_stock_count": out_of_stock_count,
            "total_inventory_items": total_items,
            "total_retail_value": round(total_retail_val, 2),
            "total_cost_value": round(total_cost_val, 2)
        }

        return jsonify({
            "success": True,
            "data": stats_data
        }), 200

    except Exception as e:
        logger.exception("Failed to calculate inventory stats: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to compute inventory stats: {str(e)}"}), 500


@inventory_bp.route("/alerts", methods=["GET"])
@require_auth
def get_inventory_alerts():
    """
    GET /api/inventory/alerts
    Retrieves real-time alerts for low-stock and out-of-stock products.
    """
    admin_client = get_supabase_admin_client()

    try:
        # Check views first
        low_stock_data = []
        out_of_stock_data = []

        try:
            ls_res = admin_client.table("low_stock_alerts").select("*").execute()
            low_stock_data = ls_res.data or []
        except Exception:
            # Query table directly
            pass

        try:
            oos_res = admin_client.table("out_of_stock_alerts").select("*").execute()
            out_of_stock_data = oos_res.data or []
        except Exception:
            pass

        # If views weren't populated or failed, calculate from inventory table
        if not low_stock_data and not out_of_stock_data:
            inv_res = admin_client.table("inventory").select("*, products(*, categories(*))").execute()
            for row in (inv_res.data or []):
                prod = row.get("products")
                if not prod or not prod.get("is_active", True):
                    continue

                cat = prod.get("categories") or {}
                qty = row.get("quantity", 0)
                threshold = row.get("low_stock_threshold", 10)

                alert_item = {
                    "product_id": prod.get("id"),
                    "product_name": prod.get("name"),
                    "sku": prod.get("sku"),
                    "category_name": cat.get("name"),
                    "quantity": qty,
                    "low_stock_threshold": threshold,
                    "reorder_point": row.get("reorder_point", 5),
                    "warehouse_location": row.get("warehouse_location"),
                    "last_restocked_at": row.get("last_restocked_at"),
                    "units_below_threshold": max(0, threshold - qty)
                }

                if qty == 0:
                    out_of_stock_data.append(alert_item)
                elif qty <= threshold:
                    low_stock_data.append(alert_item)

        return jsonify({
            "success": True,
            "data": {
                "low_stock": low_stock_data,
                "out_of_stock": out_of_stock_data,
                "low_stock_count": len(low_stock_data),
                "out_of_stock_count": len(out_of_stock_data),
                "total_alerts": len(low_stock_data) + len(out_of_stock_data)
            }
        }), 200

    except Exception as e:
        logger.exception("Failed to retrieve inventory alerts: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to retrieve alerts: {str(e)}"}), 500


@inventory_bp.route("/<int:product_id>", methods=["PUT"])
@require_role(["admin", "staff"])
def update_inventory_quantity(product_id: int):
    """
    PUT /api/inventory/:product_id
    Updates inventory quantity for a product and logs transaction.
    Staff and Admins can update quantity.
    Admins can also modify thresholds and warehouse location.
    Accepts:
    - `quantity_change`: positive or negative delta
    - OR `new_quantity`: target quantity
    - `transaction_type`: 'in', 'out', or 'adjustment'
    - `reason`: description / audit memo
    - `low_stock_threshold`, `reorder_point`, `warehouse_location` (admin only)
    """
    data = request.get_json(silent=True) or {}
    user_id = g.user.get("id")
    user_role = g.user.get("role", "staff")

    transaction_type = data.get("transaction_type", "").strip().lower()
    reason = data.get("reason", "").strip() or None

    quantity_change = data.get("quantity_change")
    new_quantity = data.get("new_quantity")

    admin_client = get_supabase_admin_client()

    try:
        # Validate target product existence
        inv_check = admin_client.table("inventory").select("*").eq("product_id", product_id).execute()
        if not inv_check.data:
            # Check if product exists in products table
            prod_check = admin_client.table("products").select("id").eq("id", product_id).execute()
            if not prod_check.data:
                return jsonify({"success": False, "error": f"Product with ID {product_id} not found."}), 404
            current_qty = 0
        else:
            current_qty = inv_check.data[0].get("quantity", 0)

        # Compute delta if new_quantity was passed
        if new_quantity is not None:
            new_quantity = int(new_quantity)
            if new_quantity < 0:
                return jsonify({"success": False, "error": "New quantity cannot be negative."}), 400
            quantity_change = new_quantity - current_qty
            if not transaction_type:
                transaction_type = "adjustment"
        elif quantity_change is not None:
            quantity_change = int(quantity_change)
            if not transaction_type:
                if quantity_change > 0:
                    transaction_type = "in"
                elif quantity_change < 0:
                    transaction_type = "out"
                else:
                    transaction_type = "adjustment"
        else:
            # If neither quantity_change nor new_quantity provided, check if updating config only
            quantity_change = 0
            if not transaction_type:
                transaction_type = "adjustment"

        if transaction_type not in ["in", "out", "adjustment"]:
            return jsonify({"success": False, "error": "Transaction type must be 'in', 'out', or 'adjustment'."}), 400

        result = {}
        if quantity_change != 0 or new_quantity is not None:
            result = execute_inventory_change(
                product_id=product_id,
                quantity_change=quantity_change,
                transaction_type=transaction_type,
                reason=reason,
                performed_by=user_id
            )

        # Admin configuration updates (thresholds, location)
        admin_updates = {}
        if user_role == "admin":
            if "low_stock_threshold" in data:
                admin_updates["low_stock_threshold"] = max(0, int(data["low_stock_threshold"]))
            if "reorder_point" in data:
                admin_updates["reorder_point"] = max(0, int(data["reorder_point"]))
            if "warehouse_location" in data:
                admin_updates["warehouse_location"] = str(data["warehouse_location"]).strip() or None

            if admin_updates:
                admin_client.table("inventory").update(admin_updates).eq("product_id", product_id).execute()

        # Fetch latest state
        latest_inv_res = admin_client.table("inventory").select("*, products(*)").eq("product_id", product_id).single().execute()

        return jsonify({
            "success": True,
            "message": "Inventory updated successfully.",
            "data": latest_inv_res.data,
            "transaction": result.get("transaction")
        }), 200

    except ValueError as ve:
        return jsonify({"success": False, "error": str(ve)}), 400
    except Exception as e:
        logger.exception("Failed to update inventory for product %s: %s", product_id, str(e))
        return jsonify({"success": False, "error": f"Failed to update inventory: {str(e)}"}), 500


@inventory_bp.route("/adjust", methods=["POST"])
@require_admin
def bulk_adjust_inventory():
    """
    POST /api/inventory/adjust
    Bulk inventory adjustment endpoint.
    Restricted to Admins only.
    Payload:
    {
      "adjustments": [
        {
          "product_id": 1,
          "quantity_change": 10,  // or "new_quantity": 25
          "transaction_type": "in", // 'in', 'out', or 'adjustment'
          "reason": "Shipment PO#998"
        },
        ...
      ]
    }
    """
    data = request.get_json(silent=True) or {}
    adjustments = data.get("adjustments")
    user_id = g.user.get("id")

    if not adjustments or not isinstance(adjustments, list):
        return jsonify({"success": False, "error": "A non-empty list of 'adjustments' is required."}), 400

    results: List[Dict[str, Any]] = []
    successful_count = 0
    failed_count = 0

    for idx, item in enumerate(adjustments):
        product_id = item.get("product_id")
        quantity_change = item.get("quantity_change")
        new_quantity = item.get("new_quantity")
        tx_type = item.get("transaction_type", "adjustment").strip().lower()
        reason = item.get("reason", f"Bulk adjustment item #{idx + 1}")

        if not product_id:
            failed_count += 1
            results.append({
                "index": idx,
                "product_id": None,
                "status": "failed",
                "error": "product_id is required."
            })
            continue

        try:
            product_id = int(product_id)
            admin_client = get_supabase_admin_client()

            # Handle new_quantity if provided
            if new_quantity is not None:
                inv_res = admin_client.table("inventory").select("quantity").eq("product_id", product_id).execute()
                curr_qty = inv_res.data[0]["quantity"] if inv_res.data else 0
                quantity_change = int(new_quantity) - curr_qty
                tx_type = "adjustment"
            elif quantity_change is not None:
                quantity_change = int(quantity_change)
            else:
                raise ValueError("Either quantity_change or new_quantity must be provided.")

            change_res = execute_inventory_change(
                product_id=product_id,
                quantity_change=quantity_change,
                transaction_type=tx_type,
                reason=reason,
                performed_by=user_id
            )

            successful_count += 1
            results.append({
                "index": idx,
                "product_id": product_id,
                "status": "success",
                "quantity_change": quantity_change,
                "transaction": change_res.get("transaction")
            })

        except Exception as item_err:
            failed_count += 1
            logger.warning("Bulk item #%s (product_id %s) failed: %s", idx, product_id, str(item_err))
            results.append({
                "index": idx,
                "product_id": product_id,
                "status": "failed",
                "error": str(item_err)
            })

    return jsonify({
        "success": True,
        "total_requested": len(adjustments),
        "successful_count": successful_count,
        "failed_count": failed_count,
        "results": results
    }), 200 if failed_count == 0 else 207


@inventory_bp.route("/transactions", methods=["GET"])
@require_auth
def list_inventory_transactions():
    """
    GET /api/inventory/transactions
    Retrieves audit log history of inventory transactions with filters:
    - product_id
    - transaction_type ('in', 'out', 'adjustment')
    - performed_by
    - start_date, end_date
    - pagination (page, per_page)
    - sorting (sort_order)
    """
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 20))))
        product_id = request.args.get("product_id", "").strip()
        transaction_type = request.args.get("transaction_type", "").strip().lower()
        performed_by = request.args.get("performed_by", "").strip()
        start_date = request.args.get("start_date", "").strip()
        end_date = request.args.get("end_date", "").strip()
        sort_order = request.args.get("sort_order", "desc").strip().lower()

        admin_client = get_supabase_admin_client()

        # Query audit log with product and user relations
        query = admin_client.table("inventory_transactions").select(
            "*, products(id, name, sku, price, image_url), profiles(id, full_name, email, role)",
            count="exact"
        )

        if product_id:
            try:
                query = query.eq("product_id", int(product_id))
            except ValueError:
                pass

        if transaction_type in ["in", "out", "adjustment"]:
            query = query.eq("transaction_type", transaction_type)

        if performed_by:
            query = query.eq("performed_by", performed_by)

        if start_date:
            query = query.gte("created_at", start_date)

        if end_date:
            query = query.lte("created_at", end_date)

        is_desc = (sort_order == "desc")
        start = (page - 1) * per_page
        end = start + per_page - 1

        query = query.order("created_at", desc=is_desc).range(start, end)
        res = query.execute()

        transactions = res.data or []
        total = res.count if res.count is not None else len(transactions)
        total_pages = math.ceil(total / per_page) if total > 0 else 1

        return jsonify({
            "success": True,
            "data": transactions,
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": total_pages,
                "has_next": page < total_pages,
                "has_prev": page > 1
            }
        }), 200

    except ValueError:
        return jsonify({"success": False, "error": "Invalid query parameters."}), 400
    except Exception as e:
        logger.exception("Failed to retrieve inventory transactions: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to retrieve transactions: {str(e)}"}), 500


@inventory_bp.route("/product/<int:product_id>", methods=["GET"])
@require_auth
def get_product_inventory_details(product_id: int):
    """
    GET /api/inventory/product/:product_id
    Retrieves full inventory details for a single product, including:
    - Product specs and category
    - Current inventory levels and stock status
    - 3D display metadata
    - Last 10 audit log transactions
    """
    admin_client = get_supabase_admin_client()

    try:
        # Fetch product and category
        prod_res = admin_client.table("products").select("*, categories(*)").eq("id", product_id).execute()
        if not prod_res.data:
            return jsonify({"success": False, "error": "Product not found."}), 404

        product = prod_res.data[0]

        # Fetch inventory
        inv_res = admin_client.table("inventory").select("*").eq("product_id", product_id).execute()
        inventory_record = inv_res.data[0] if inv_res.data else {
            "quantity": 0,
            "low_stock_threshold": 10,
            "reorder_point": 5,
            "warehouse_location": None,
            "last_restocked_at": None,
            "updated_at": None
        }

        # Calculate values
        qty = inventory_record.get("quantity", 0)
        threshold = inventory_record.get("low_stock_threshold", 10)
        price = float(product.get("price", 0.0) or 0.0)
        cost_price = float(product.get("cost_price", 0.0) or 0.0)

        stock_status = "in_stock"
        if qty == 0:
            stock_status = "out_of_stock"
        elif qty <= threshold:
            stock_status = "low_stock"

        # Fetch recent 10 transactions
        tx_res = admin_client.table("inventory_transactions").select(
            "id, transaction_type, quantity_change, previous_quantity, new_quantity, reason, created_at, profiles(full_name, email)"
        ).eq("product_id", product_id).order("created_at", desc=True).limit(10).execute()

        detail_response = {
            "product": product,
            "inventory": inventory_record,
            "analytics": {
                "stock_status": stock_status,
                "total_retail_value": round(qty * price, 2),
                "total_cost_value": round(qty * cost_price, 2),
                "units_below_threshold": max(0, threshold - qty) if qty <= threshold else 0
            },
            "recent_transactions": tx_res.data or []
        }

        return jsonify({
            "success": True,
            "data": detail_response
        }), 200

    except Exception as e:
        logger.exception("Failed to get product inventory %s: %s", product_id, str(e))
        return jsonify({"success": False, "error": f"Failed to retrieve product inventory: {str(e)}"}), 500
