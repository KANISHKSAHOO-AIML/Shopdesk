import logging
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g
from services.supabase_client import get_supabase_admin_client
from middleware.auth import require_auth, require_admin

logger = logging.getLogger(__name__)

transactions_bp = Blueprint("transactions", __name__)


def _generate_ref(prefix: str) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    return f"{prefix}-{stamp}"


@transactions_bp.route("/sales", methods=["GET"])
@require_auth
def list_sales():
    """
    GET /api/transactions/sales
    Lists all sales invoices joined with customer details and line items.
    """
    try:
        admin_client = get_supabase_admin_client()
        search = request.args.get("search", "").strip()
        customer_id = request.args.get("customer_id", "").strip()
        start_date = request.args.get("start_date", "").strip()
        end_date = request.args.get("end_date", "").strip()

        query = (
            admin_client.table("sales")
            .select("*, customers(id, name, email, phone, address), sale_items(*, products(id, name, sku))")
            .order("sale_date", desc=True)
            .limit(1000)
        )

        if customer_id:
            query = query.eq("customer_id", int(customer_id))
        if search:
            query = query.ilike("invoice_number", f"%{search}%")
        if start_date:
            query = query.gte("sale_date", start_date)
        if end_date:
            query = query.lte("sale_date", end_date)

        res = query.execute()
        return jsonify({"success": True, "data": res.data or []}), 200
    except Exception as e:
        logger.exception("Failed to list sales: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to fetch sales: {str(e)}"}), 500


@transactions_bp.route("/sales/<int:sale_id>", methods=["GET"])
@require_auth
def get_sale(sale_id: int):
    """GET /api/transactions/sales/:id — Fetch a single invoice with line items."""
    try:
        admin_client = get_supabase_admin_client()
        res = (
            admin_client.table("sales")
            .select("*, customers(*), sale_items(*, products(id, name, sku, price, cost_price)), profiles(full_name, email)")
            .eq("id", sale_id)
            .execute()
        )
        if not res.data:
            return jsonify({"success": False, "error": "Sale invoice not found."}), 404
        return jsonify({"success": True, "data": res.data[0]}), 200
    except Exception as e:
        logger.exception("Failed to get sale %s: %s", sale_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@transactions_bp.route("/sales", methods=["POST"])
@require_auth
def create_sale():
    """
    POST /api/transactions/sales
    Records a POS sale transaction, validates stock availability, decrements
    inventory automatically, and surfaces low-stock / out-of-stock alerts.
    """
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    customer_id = data.get("customer_id") or None
    tax_rate = float(data.get("tax_rate") or 0)
    discount_amount = float(data.get("discount_amount") or 0)
    payment_method = str(data.get("payment_method") or "cash").strip().lower()
    payment_status = str(data.get("payment_status") or "paid").strip().lower()
    notes = str(data.get("notes") or "").strip() or None
    performed_by = g.user.get("id")

    if not items:
        return jsonify({"success": False, "error": "Cannot complete sale with an empty cart."}), 400

    admin_client = get_supabase_admin_client()

    # Validate customer_id if passed
    if customer_id is not None:
        customer_id = int(customer_id)

    # Pre-validate stock availability for responsive UX errors
    product_ids = [int(it["product_id"]) for it in items]
    inv_res = admin_client.table("inventory").select("product_id, quantity, low_stock_threshold, products(id, name, sku, price, cost_price)").in_("product_id", product_ids).execute()
    inv_map = {row["product_id"]: row for row in (inv_res.data or [])}

    for it in items:
        pid = int(it["product_id"])
        qty = int(it.get("quantity") or 0)
        if qty <= 0:
            return jsonify({"success": False, "error": "Item quantity must be greater than 0."}), 400
        inv_row = inv_map.get(pid)
        avail = int(inv_row.get("quantity") or 0) if inv_row else 0
        prod_name = (inv_row.get("products") or {}).get("name", f"Product #{pid}") if inv_row else f"Product #{pid}"
        if avail < qty:
            return jsonify({
                "success": False,
                "error": f"Insufficient stock for '{prod_name}': available {avail}, requested {qty}."
            }), 400

    # Execute atomic SQL RPC `record_sale_transaction`
    try:
        rpc_res = admin_client.rpc(
            "record_sale_transaction",
            {
                "p_customer_id": customer_id,
                "p_items": items,
                "p_tax_rate": tax_rate,
                "p_discount_amount": discount_amount,
                "p_payment_method": payment_method,
                "p_payment_status": payment_status,
                "p_notes": notes,
                "p_performed_by": performed_by,
            },
        ).execute()

        result_payload = rpc_res.data or {}
        sale_id = result_payload.get("sale_id")

        sale_detail = None
        if sale_id:
            s_res = (
                admin_client.table("sales")
                .select("*, customers(*), sale_items(*, products(id, name, sku))")
                .eq("id", sale_id)
                .single()
                .execute()
            )
            sale_detail = s_res.data

        return jsonify({
            "success": True,
            "message": f"Invoice {result_payload.get('invoice_number')} recorded.",
            "data": sale_detail or result_payload,
            "alerts": result_payload.get("alerts") or [],
        }), 201
    except Exception as e:
        logger.exception("Failed to record sale: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to record sale: {str(e)}"}), 400


@transactions_bp.route("/purchases", methods=["GET"])
@require_auth
def list_purchases():
    """GET /api/transactions/purchases — Lists all purchase orders with supplier & line items."""
    try:
        admin_client = get_supabase_admin_client()
        search = request.args.get("search", "").strip()
        supplier_id = request.args.get("supplier_id", "").strip()
        start_date = request.args.get("start_date", "").strip()
        end_date = request.args.get("end_date", "").strip()

        query = (
            admin_client.table("purchases")
            .select("*, suppliers(id, name, email, phone), purchase_items(*, products(id, name, sku))")
            .order("purchase_date", desc=True)
        )

        if supplier_id:
            query = query.eq("supplier_id", int(supplier_id))
        if search:
            query = query.ilike("purchase_number", f"%{search}%")
        if start_date:
            query = query.gte("purchase_date", start_date)
        if end_date:
            query = query.lte("purchase_date", end_date)

        res = query.execute()
        return jsonify({"success": True, "data": res.data or []}), 200
    except Exception as e:
        logger.exception("Failed to list purchases: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to fetch purchases: {str(e)}"}), 500


@transactions_bp.route("/purchases/<int:purchase_id>", methods=["GET"])
@require_auth
def get_purchase(purchase_id: int):
    """GET /api/transactions/purchases/:id — Fetch a single purchase order."""
    try:
        admin_client = get_supabase_admin_client()
        res = (
            admin_client.table("purchases")
            .select("*, suppliers(*), purchase_items(*, products(id, name, sku))")
            .eq("id", purchase_id)
            .execute()
        )
        if not res.data:
            return jsonify({"success": False, "error": "Purchase order not found."}), 404
        return jsonify({"success": True, "data": res.data[0]}), 200
    except Exception as e:
        logger.exception("Failed to fetch purchase %s: %s", purchase_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@transactions_bp.route("/purchases", methods=["POST"])
@require_auth
def create_purchase():
    """
    POST /api/transactions/purchases
    Records a purchase order and automatically increments inventory stock.
    """
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    supplier_id = data.get("supplier_id") or None
    tax_rate = float(data.get("tax_rate") or 0)
    discount_amount = float(data.get("discount_amount") or 0)
    payment_method = str(data.get("payment_method") or "bank_transfer").strip().lower()
    notes = str(data.get("notes") or "").strip() or None
    performed_by = g.user.get("id")

    if not items:
        return jsonify({"success": False, "error": "At least one item is required for a purchase order."}), 400

    for it in items:
        if int(it.get("quantity") or 0) <= 0:
            return jsonify({"success": False, "error": "Purchase item quantity must be positive."}), 400
        if float(it.get("unit_cost") or 0) < 0:
            return jsonify({"success": False, "error": "Unit cost cannot be negative."}), 400

    if supplier_id is not None:
        supplier_id = int(supplier_id)

    admin_client = get_supabase_admin_client()

    try:
        rpc_res = admin_client.rpc(
            "record_purchase_transaction",
            {
                "p_supplier_id": supplier_id,
                "p_items": items,
                "p_tax_rate": tax_rate,
                "p_discount_amount": discount_amount,
                "p_payment_method": payment_method,
                "p_notes": notes,
                "p_performed_by": performed_by,
            },
        ).execute()

        result_payload = rpc_res.data or {}
        purchase_id = result_payload.get("purchase_id")

        purchase_detail = None
        if purchase_id:
            p_res = (
                admin_client.table("purchases")
                .select("*, suppliers(*), purchase_items(*, products(id, name, sku))")
                .eq("id", purchase_id)
                .single()
                .execute()
            )
            purchase_detail = p_res.data

        return jsonify({
            "success": True,
            "message": f"Purchase Order {result_payload.get('purchase_number')} recorded and inventory restocked.",
            "data": purchase_detail or result_payload,
        }), 201
    except Exception as e:
        logger.exception("Failed to record purchase: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to record purchase: {str(e)}"}), 400
