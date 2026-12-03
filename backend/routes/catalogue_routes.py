import math
import logging
from flask import Blueprint, request, jsonify, g
from services.supabase_client import get_supabase_admin_client
from middleware.auth import require_auth, require_admin

logger = logging.getLogger(__name__)

catalogue_bp = Blueprint("catalogue", __name__)


# ==============================================================================
# CATEGORY ENDPOINTS
# ==============================================================================

@catalogue_bp.route("/categories", methods=["GET"])
@require_auth
def list_categories():
    """
    GET /api/catalogue/categories
    Lists all categories with product counts and 3D visual attributes.
    """
    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("categories").select("*, products(count)").order("name", desc=False).execute()
        categories = res.data or []

        # Format product counts cleanly
        formatted = []
        for cat in categories:
            prod_info = cat.pop("products", [])
            product_count = 0
            if isinstance(prod_info, list) and len(prod_info) > 0:
                product_count = prod_info[0].get("count", 0)
            elif isinstance(prod_info, dict):
                product_count = prod_info.get("count", 0)

            cat["product_count"] = product_count
            formatted.append(cat)

        return jsonify({
            "success": True,
            "data": formatted
        }), 200

    except Exception as e:
        logger.exception("Failed to fetch categories: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to fetch categories: {str(e)}"}), 500


@catalogue_bp.route("/categories", methods=["POST"])
@require_admin
def create_category():
    """
    POST /api/catalogue/categories
    Creates a new product category.
    Restricted to Admins only.
    """
    data = request.get_json(silent=True) or {}
    name = data.get("name", "").strip()
    description = data.get("description", "").strip() or None
    icon = data.get("icon", "").strip() or None
    color = data.get("color", "#3B82F6").strip()

    if not name:
        return jsonify({"success": False, "error": "Category name is required."}), 400

    admin_client = get_supabase_admin_client()

    try:
        # Check uniqueness
        existing = admin_client.table("categories").select("id").ilike("name", name).execute()
        if existing.data and len(existing.data) > 0:
            return jsonify({"success": False, "error": f"A category named '{name}' already exists."}), 409

        insert_payload = {
            "name": name,
            "description": description,
            "icon": icon,
            "color": color
        }
        res = admin_client.table("categories").insert(insert_payload).execute()
        new_category = res.data[0] if res.data else insert_payload

        return jsonify({
            "success": True,
            "message": "Category created successfully.",
            "data": new_category
        }), 201

    except Exception as e:
        logger.exception("Failed to create category: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to create category: {str(e)}"}), 500


@catalogue_bp.route("/categories/<int:category_id>", methods=["PUT"])
@require_admin
def update_category(category_id: int):
    """
    PUT /api/catalogue/categories/:id
    Updates category attributes (name, description, icon, color).
    Restricted to Admins only.
    """
    data = request.get_json(silent=True) or {}
    admin_client = get_supabase_admin_client()

    try:
        # Check existence
        existing = admin_client.table("categories").select("*").eq("id", category_id).execute()
        if not existing.data:
            return jsonify({"success": False, "error": "Category not found."}), 404

        update_payload = {}
        if "name" in data:
            name = str(data["name"]).strip()
            if not name:
                return jsonify({"success": False, "error": "Category name cannot be empty."}), 400
            # Check unique name conflict
            name_check = admin_client.table("categories").select("id").ilike("name", name).neq("id", category_id).execute()
            if name_check.data and len(name_check.data) > 0:
                return jsonify({"success": False, "error": f"Category name '{name}' is already in use."}), 409
            update_payload["name"] = name

        if "description" in data:
            update_payload["description"] = str(data["description"]).strip() or None
        if "icon" in data:
            update_payload["icon"] = str(data["icon"]).strip() or None
        if "color" in data:
            update_payload["color"] = str(data["color"]).strip() or "#3B82F6"

        if not update_payload:
            return jsonify({"success": False, "error": "No update fields provided."}), 400

        res = admin_client.table("categories").update(update_payload).eq("id", category_id).execute()
        updated_category = res.data[0] if res.data else None

        return jsonify({
            "success": True,
            "message": "Category updated successfully.",
            "data": updated_category
        }), 200

    except Exception as e:
        logger.exception("Failed to update category %s: %s", category_id, str(e))
        return jsonify({"success": False, "error": f"Failed to update category: {str(e)}"}), 500


@catalogue_bp.route("/categories/<int:category_id>", methods=["DELETE"])
@require_admin
def delete_category(category_id: int):
    """
    DELETE /api/catalogue/categories/:id
    Deletes a category. Associated products will have category_id set to null.
    Restricted to Admins only.
    """
    admin_client = get_supabase_admin_client()

    try:
        existing = admin_client.table("categories").select("id, name").eq("id", category_id).execute()
        if not existing.data:
            return jsonify({"success": False, "error": "Category not found."}), 404

        admin_client.table("categories").delete().eq("id", category_id).execute()

        return jsonify({
            "success": True,
            "message": f"Category '{existing.data[0]['name']}' deleted successfully."
        }), 200

    except Exception as e:
        logger.exception("Failed to delete category %s: %s", category_id, str(e))
        return jsonify({"success": False, "error": f"Failed to delete category: {str(e)}"}), 500


# ==============================================================================
# PRODUCT ENDPOINTS
# ==============================================================================

@catalogue_bp.route("/products", methods=["GET"])
@require_auth
def list_products():
    """
    GET /api/catalogue/products
    Lists products with search, category filtering, status filtering, sorting, and pagination.
    Includes related category and inventory information.
    """
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 20))))
        search = request.args.get("search", "").strip()
        category_id = request.args.get("category_id", "").strip()
        is_active = request.args.get("is_active", "").strip().lower()
        sort_by = request.args.get("sort_by", "created_at").strip().lower()
        sort_order = request.args.get("sort_order", "desc").strip().lower()

        allowed_sort_fields = ["name", "price", "cost_price", "sku", "created_at", "updated_at"]
        if sort_by not in allowed_sort_fields:
            sort_by = "created_at"
        is_descending = (sort_order == "desc")

        admin_client = get_supabase_admin_client()

        # Query products with nested category and inventory
        query = admin_client.table("products").select("*, categories(*), inventory(*)", count="exact")

        if search:
            query = query.or_(f"name.ilike.%{search}%,sku.ilike.%{search}%,description.ilike.%{search}%")

        if category_id:
            try:
                query = query.eq("category_id", int(category_id))
            except ValueError:
                pass

        if is_active in ["true", "1"]:
            query = query.eq("is_active", True)
        elif is_active in ["false", "0"]:
            query = query.eq("is_active", False)

        start = (page - 1) * per_page
        end = start + per_page - 1

        query = query.order(sort_by, desc=is_descending).range(start, end)
        res = query.execute()

        products = res.data or []
        total = res.count if res.count is not None else len(products)
        total_pages = math.ceil(total / per_page) if total > 0 else 1

        # Flatten inventory object if single item
        for prod in products:
            inv = prod.get("inventory")
            if isinstance(inv, list) and len(inv) > 0:
                prod["inventory"] = inv[0]
            elif isinstance(inv, list) and len(inv) == 0:
                prod["inventory"] = None

        return jsonify({
            "success": True,
            "data": products,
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
        return jsonify({"success": False, "error": "Invalid pagination or query parameters."}), 400
    except Exception as e:
        logger.exception("Failed to fetch products: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to list products: {str(e)}"}), 500


@catalogue_bp.route("/products/<int:product_id>", methods=["GET"])
@require_auth
def get_product(product_id: int):
    """
    GET /api/catalogue/products/:id
    Retrieves a single product with full category, inventory status, and recent activity.
    """
    admin_client = get_supabase_admin_client()

    try:
        res = admin_client.table("products").select(
            "*, categories(*), inventory(*)"
        ).eq("id", product_id).execute()

        if not res.data:
            return jsonify({"success": False, "error": "Product not found."}), 404

        product = res.data[0]
        inv = product.get("inventory")
        if isinstance(inv, list) and len(inv) > 0:
            product["inventory"] = inv[0]
        elif isinstance(inv, list) and len(inv) == 0:
            product["inventory"] = None

        # Fetch recent transactions for this product
        tx_res = admin_client.table("inventory_transactions").select(
            "id, transaction_type, quantity_change, previous_quantity, new_quantity, reason, created_at, profiles(full_name, email)"
        ).eq("product_id", product_id).order("created_at", desc=True).limit(5).execute()

        product["recent_transactions"] = tx_res.data or []

        return jsonify({
            "success": True,
            "data": product
        }), 200

    except Exception as e:
        logger.exception("Failed to get product %s: %s", product_id, str(e))
        return jsonify({"success": False, "error": f"Failed to retrieve product: {str(e)}"}), 500


@catalogue_bp.route("/products", methods=["POST"])
@require_admin
def create_product():
    """
    POST /api/catalogue/products
    Creates a new product in the catalogue and initializes its inventory entry.
    Restricted to Admins only.
    """
    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    sku = data.get("sku", "").strip().upper()
    price = data.get("price")
    cost_price = data.get("cost_price", 0.0)
    category_id = data.get("category_id")
    description = data.get("description", "").strip() or None
    image_url = data.get("image_url", "").strip() or None
    barcode = data.get("barcode", "").strip() or None
    is_active = data.get("is_active", True)

    # Inventory fields
    initial_quantity = max(0, int(data.get("initial_quantity", 0)))
    low_stock_threshold = max(0, int(data.get("low_stock_threshold", 10)))
    reorder_point = max(0, int(data.get("reorder_point", 5)))
    warehouse_location = data.get("warehouse_location", "").strip() or None

    # Validations
    if not name:
        return jsonify({"success": False, "error": "Product name is required."}), 400
    if not sku:
        return jsonify({"success": False, "error": "SKU is required."}), 400
    if price is None:
        return jsonify({"success": False, "error": "Product price is required."}), 400

    try:
        price = float(price)
        cost_price = float(cost_price)
        if price < 0 or cost_price < 0:
            return jsonify({"success": False, "error": "Prices cannot be negative."}), 400
    except ValueError:
        return jsonify({"success": False, "error": "Price and cost price must be numeric."}), 400

    admin_client = get_supabase_admin_client()

    try:
        # Check SKU uniqueness
        sku_check = admin_client.table("products").select("id").eq("sku", sku).execute()
        if sku_check.data and len(sku_check.data) > 0:
            return jsonify({"success": False, "error": f"Product with SKU '{sku}' already exists."}), 409

        # Validate category_id if provided
        if category_id:
            cat_check = admin_client.table("categories").select("id").eq("id", int(category_id)).execute()
            if not cat_check.data:
                return jsonify({"success": False, "error": f"Category ID {category_id} does not exist."}), 400

        # Insert product
        product_payload = {
            "name": name,
            "sku": sku,
            "price": price,
            "cost_price": cost_price,
            "category_id": int(category_id) if category_id else None,
            "description": description,
            "image_url": image_url,
            "barcode": barcode,
            "is_active": bool(is_active)
        }
        prod_res = admin_client.table("products").insert(product_payload).execute()
        if not prod_res.data:
            return jsonify({"success": False, "error": "Failed to create product."}), 500

        created_product = prod_res.data[0]
        product_id = created_product["id"]

        # Initialize inventory record
        inventory_payload = {
            "product_id": product_id,
            "quantity": initial_quantity,
            "low_stock_threshold": low_stock_threshold,
            "reorder_point": reorder_point,
            "warehouse_location": warehouse_location,
            "last_restocked_at": "now()" if initial_quantity > 0 else None
        }
        inv_res = admin_client.table("inventory").insert(inventory_payload).execute()
        created_inventory = inv_res.data[0] if inv_res.data else inventory_payload

        # Log initial inventory transaction if quantity > 0
        if initial_quantity > 0:
            tx_payload = {
                "product_id": product_id,
                "transaction_type": "in",
                "quantity_change": initial_quantity,
                "previous_quantity": 0,
                "new_quantity": initial_quantity,
                "reason": "Initial inventory stock setup",
                "performed_by": g.user.get("id")
            }
            admin_client.table("inventory_transactions").insert(tx_payload).execute()

        created_product["inventory"] = created_inventory

        return jsonify({
            "success": True,
            "message": "Product and inventory initialized successfully.",
            "data": created_product
        }), 201

    except Exception as e:
        logger.exception("Failed to create product: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to create product: {str(e)}"}), 500


@catalogue_bp.route("/products/<int:product_id>", methods=["PUT"])
@require_admin
def update_product(product_id: int):
    """
    PUT /api/catalogue/products/:id
    Updates product specifications and/or inventory configuration.
    Restricted to Admins only.
    """
    data = request.get_json(silent=True) or {}
    admin_client = get_supabase_admin_client()

    try:
        # Check product existence
        existing = admin_client.table("products").select("*").eq("id", product_id).execute()
        if not existing.data:
            return jsonify({"success": False, "error": "Product not found."}), 404

        update_payload = {}

        if "name" in data:
            name = str(data["name"]).strip()
            if not name:
                return jsonify({"success": False, "error": "Product name cannot be empty."}), 400
            update_payload["name"] = name

        if "sku" in data:
            sku = str(data["sku"]).strip().upper()
            if not sku:
                return jsonify({"success": False, "error": "SKU cannot be empty."}), 400
            # Ensure unique SKU
            sku_check = admin_client.table("products").select("id").eq("sku", sku).neq("id", product_id).execute()
            if sku_check.data and len(sku_check.data) > 0:
                return jsonify({"success": False, "error": f"SKU '{sku}' is already in use."}), 409
            update_payload["sku"] = sku

        if "price" in data:
            price = float(data["price"])
            if price < 0:
                return jsonify({"success": False, "error": "Price cannot be negative."}), 400
            update_payload["price"] = price

        if "cost_price" in data:
            cost_price = float(data["cost_price"])
            if cost_price < 0:
                return jsonify({"success": False, "error": "Cost price cannot be negative."}), 400
            update_payload["cost_price"] = cost_price

        if "category_id" in data:
            cat_id = data["category_id"]
            if cat_id is not None:
                cat_check = admin_client.table("categories").select("id").eq("id", int(cat_id)).execute()
                if not cat_check.data:
                    return jsonify({"success": False, "error": f"Category ID {cat_id} does not exist."}), 400
                update_payload["category_id"] = int(cat_id)
            else:
                update_payload["category_id"] = None

        if "description" in data:
            update_payload["description"] = str(data["description"]).strip() or None
        if "image_url" in data:
            update_payload["image_url"] = str(data["image_url"]).strip() or None
        if "barcode" in data:
            update_payload["barcode"] = str(data["barcode"]).strip() or None
        if "is_active" in data:
            update_payload["is_active"] = bool(data["is_active"])

        # Inventory configuration updates
        inv_payload = {}
        if "low_stock_threshold" in data:
            inv_payload["low_stock_threshold"] = max(0, int(data["low_stock_threshold"]))
        if "reorder_point" in data:
            inv_payload["reorder_point"] = max(0, int(data["reorder_point"]))
        if "warehouse_location" in data:
            inv_payload["warehouse_location"] = str(data["warehouse_location"]).strip() or None

        # Execute product update if fields present
        if update_payload:
            admin_client.table("products").update(update_payload).eq("id", product_id).execute()

        # Execute inventory config update if fields present
        if inv_payload:
            admin_client.table("inventory").update(inv_payload).eq("product_id", product_id).execute()

        # Fetch updated product with full relations
        res = admin_client.table("products").select("*, categories(*), inventory(*)").eq("id", product_id).single().execute()
        updated_product = res.data

        if updated_product and isinstance(updated_product.get("inventory"), list) and len(updated_product["inventory"]) > 0:
            updated_product["inventory"] = updated_product["inventory"][0]

        return jsonify({
            "success": True,
            "message": "Product updated successfully.",
            "data": updated_product
        }), 200

    except ValueError as ve:
        return jsonify({"success": False, "error": f"Invalid input format: {str(ve)}"}), 400
    except Exception as e:
        logger.exception("Failed to update product %s: %s", product_id, str(e))
        return jsonify({"success": False, "error": f"Failed to update product: {str(e)}"}), 500


@catalogue_bp.route("/products/<int:product_id>", methods=["DELETE"])
@require_admin
def delete_product(product_id: int):
    """
    DELETE /api/catalogue/products/:id
    Deletes a product from the catalogue. Cascades to inventory and inventory transactions.
    Restricted to Admins only.
    """
    admin_client = get_supabase_admin_client()

    try:
        existing = admin_client.table("products").select("id, name, sku").eq("id", product_id).execute()
        if not existing.data:
            return jsonify({"success": False, "error": "Product not found."}), 404

        product_name = existing.data[0]["name"]
        admin_client.table("products").delete().eq("id", product_id).execute()

        return jsonify({
            "success": True,
            "message": f"Product '{product_name}' and all associated inventory records deleted successfully."
        }), 200

    except Exception as e:
        logger.exception("Failed to delete product %s: %s", product_id, str(e))
        return jsonify({"success": False, "error": f"Failed to delete product: {str(e)}"}), 500
