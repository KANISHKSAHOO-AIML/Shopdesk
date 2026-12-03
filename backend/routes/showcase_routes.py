import logging
from datetime import datetime, timedelta, timezone
from flask import Blueprint, jsonify
from services.supabase_client import get_supabase_admin_client
from services.kirana_showcase import (
    DEMO_CUST_TAX_IDS,
    DEMO_SKUS,
    DEMO_SUPPLIER_EMAILS,
    generate_kirana_history,
)
from middleware.auth import require_auth

logger = logging.getLogger(__name__)

showcase_bp = Blueprint("showcase", __name__)


def _iso_days_ago(days: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def _table_has_column(admin_client, table: str, column: str = "is_demo") -> bool:
    try:
        admin_client.table(table).select(column).limit(1).execute()
        return True
    except Exception:
        return False


def _insert_in_chunks(admin_client, table: str, rows: list, chunk_size: int = 120) -> list:
    inserted = []
    for start in range(0, len(rows), chunk_size):
        chunk = rows[start : start + chunk_size]
        if chunk:
            res = admin_client.table(table).insert(chunk).execute()
            inserted.extend(res.data or [])
    return inserted


def _clear_direct_tables(admin_client) -> dict:
    """Safely removes showcase items tracked by deterministic SKUs/refs (and is_demo if column exists)."""
    has_demo_col = _table_has_column(admin_client, "products", "is_demo")

    # 1. Remove demo sales + sale_items
    demo_sale_ids = set()
    res_inv_prefix = admin_client.table("sales").select("id").ilike("invoice_number", "INV-DEMO-%").execute()
    for row in (res_inv_prefix.data or []):
        demo_sale_ids.add(row["id"])
    if has_demo_col:
        res_demo_sales = admin_client.table("sales").select("id").eq("is_demo", True).execute()
        for row in (res_demo_sales.data or []):
            demo_sale_ids.add(row["id"])

    if demo_sale_ids:
        sale_id_list = list(demo_sale_ids)
        for i in range(0, len(sale_id_list), 200):
            batch = sale_id_list[i : i + 200]
            admin_client.table("sale_items").delete().in_("sale_id", batch).execute()
            admin_client.table("sales").delete().in_("id", batch).execute()

    # 2. Remove demo purchases + purchase_items
    demo_purch_ids = set()
    res_po_prefix = admin_client.table("purchases").select("id").ilike("purchase_number", "PO-DEMO-%").execute()
    for row in (res_po_prefix.data or []):
        demo_purch_ids.add(row["id"])
    if has_demo_col and _table_has_column(admin_client, "purchases", "is_demo"):
        res_demo_po = admin_client.table("purchases").select("id").eq("is_demo", True).execute()
        for row in (res_demo_po.data or []):
            demo_purch_ids.add(row["id"])

    if demo_purch_ids:
        po_id_list = list(demo_purch_ids)
        for i in range(0, len(po_id_list), 200):
            batch = po_id_list[i : i + 200]
            admin_client.table("purchase_items").delete().in_("purchase_id", batch).execute()
            admin_client.table("purchases").delete().in_("id", batch).execute()

    # 3. Remove demo products + FK children without touching genuine user rows
    demo_prod_ids = set()
    prod_sku_res = admin_client.table("products").select("id").in_("sku", DEMO_SKUS).execute()
    for row in (prod_sku_res.data or []):
        demo_prod_ids.add(row["id"])
    if has_demo_col:
        prod_flag_res = admin_client.table("products").select("id").eq("is_demo", True).execute()
        for row in (prod_flag_res.data or []):
            demo_prod_ids.add(row["id"])

    if demo_prod_ids:
        pid_list = list(demo_prod_ids)
        admin_client.table("inventory_transactions").delete().in_("product_id", pid_list).execute()
        admin_client.table("inventory").delete().in_("product_id", pid_list).execute()
        admin_client.table("sale_items").delete().in_("product_id", pid_list).execute()
        admin_client.table("purchase_items").delete().in_("product_id", pid_list).execute()
        admin_client.table("products").delete().in_("id", pid_list).execute()

    # 4. Remove demo customers & suppliers
    admin_client.table("customers").delete().in_("tax_id", DEMO_CUST_TAX_IDS).execute()
    admin_client.table("suppliers").delete().in_("email", DEMO_SUPPLIER_EMAILS).execute()

    # 5. Clean unused demo categories only when no user product references them
    demo_cat_names = [
        "Groceries & Staples",
        "Beverages & Dairy",
        "Snacks & Packaged Foods",
        "Household & Daily Essentials",
    ]
    cat_res = admin_client.table("categories").select("id, name").in_("name", demo_cat_names).execute()
    for cat in (cat_res.data or []):
        used = admin_client.table("products").select("id").eq("category_id", cat["id"]).limit(1).execute()
        if not (used.data or []):
            admin_client.table("categories").delete().eq("id", cat["id"]).execute()

    return {"cleared": True, "products_removed": len(demo_prod_ids)}


def _seed_direct_tables(admin_client) -> dict:
    """Seeds the 50-day kirana shop showcase dataset cleanly into Supabase."""
    has_demo_col = _table_has_column(admin_client, "products", "is_demo")
    has_cat_demo = _table_has_column(admin_client, "categories", "is_demo")
    has_inv_demo = _table_has_column(admin_client, "inventory", "is_demo")

    _clear_direct_tables(admin_client)
    dataset = generate_kirana_history(num_days=50)

    # 1. Categories
    cat_id_map = {}
    for cat in dataset["categories"]:
        existing = admin_client.table("categories").select("id, name").ilike("name", cat["name"]).limit(1).execute()
        if existing.data:
            cat_id_map[cat["name"]] = existing.data[0]["id"]
        else:
            payload = dict(cat)
            if has_cat_demo:
                payload["is_demo"] = True
            ins = admin_client.table("categories").insert(payload).execute()
            cat_id_map[cat["name"]] = ins.data[0]["id"]

    # 2. Products + Inventory
    prod_rows_payload = []
    for item in dataset["products"]:
        p_payload = {
            "name": item["name"],
            "sku": item["sku"],
            "description": item["description"],
            "category_id": cat_id_map.get(item["category"]),
            "price": item["price"],
            "cost_price": item["cost_price"],
            "is_active": True,
        }
        if has_demo_col:
            p_payload["is_demo"] = True
        prod_rows_payload.append(p_payload)

    inserted_prods = _insert_in_chunks(admin_client, "products", prod_rows_payload, chunk_size=50)
    sku_to_id = {row["sku"]: row["id"] for row in inserted_prods}

    inv_payloads = []
    for item in dataset["products"]:
        pid = sku_to_id.get(item["sku"])
        if not pid:
            continue
        inv_payload = {
            "product_id": pid,
            "quantity": item["stock"],
            "low_stock_threshold": item["threshold"],
            "reorder_point": max(2, item["threshold"] // 2),
            "warehouse_location": item["warehouse"],
            "last_restocked_at": _iso_days_ago(2 if item["stock"] > 0 else 11),
        }
        if has_inv_demo:
            inv_payload["is_demo"] = True
        inv_payloads.append(inv_payload)

    _insert_in_chunks(admin_client, "inventory", inv_payloads, chunk_size=50)

    # 3. Customers & Suppliers
    cust_payloads = [dict(c) for c in dataset["customers"]]
    if _table_has_column(admin_client, "customers", "is_demo"):
        for cp in cust_payloads:
            cp["is_demo"] = True
    cust_rows = admin_client.table("customers").insert(cust_payloads).execute().data or []

    sup_payloads = [dict(s) for s in dataset["suppliers"]]
    if _table_has_column(admin_client, "suppliers", "is_demo"):
        for sp in sup_payloads:
            sp["is_demo"] = True
    sup_rows = admin_client.table("suppliers").insert(sup_payloads).execute().data or []

    # 4. Multi-Week Purchase Orders & Purchase Items
    has_po_demo = _table_has_column(admin_client, "purchases", "is_demo")
    po_header_payloads = []
    for po in dataset["purchases"]:
        sup_idx = po["supplier_idx"]
        payload = {
            "purchase_number": po["purchase_number"],
            "supplier_id": sup_rows[sup_idx]["id"] if sup_idx < len(sup_rows) else None,
            "purchase_date": po["purchase_date"],
            "subtotal": po["subtotal"],
            "tax_rate": po["tax_rate"],
            "tax_amount": po["tax_amount"],
            "discount_amount": po["discount_amount"],
            "total_amount": po["total_amount"],
            "payment_method": po["payment_method"],
            "status": po["status"],
        }
        if has_po_demo:
            payload["is_demo"] = True
        po_header_payloads.append(payload)

    inserted_pos = _insert_in_chunks(admin_client, "purchases", po_header_payloads, chunk_size=50)
    po_num_to_id = {row["purchase_number"]: row["id"] for row in inserted_pos}

    po_item_payloads = []
    for po in dataset["purchases"]:
        po_id = po_num_to_id.get(po["purchase_number"])
        if not po_id:
            continue
        for li in po["items"]:
            pid = sku_to_id.get(li["sku"])
            if not pid:
                continue
            po_item_payloads.append({
                "purchase_id": po_id,
                "product_id": pid,
                "quantity": li["quantity"],
                "unit_cost": li["unit_cost"],
                "total_cost": li["line_total"],
            })

    _insert_in_chunks(admin_client, "purchase_items", po_item_payloads, chunk_size=150)

    # 5. 50-Day Sales Invoices & Line Items (bulk inserted cleanly in batches)
    has_sale_demo = _table_has_column(admin_client, "sales", "is_demo")
    sale_header_payloads = []
    for s in dataset["sales"]:
        c_idx = s["customer_idx"]
        payload = {
            "invoice_number": s["invoice_number"],
            "customer_id": cust_rows[c_idx]["id"] if c_idx < len(cust_rows) else None,
            "sale_date": s["sale_date"],
            "subtotal": s["subtotal"],
            "tax_rate": s["tax_rate"],
            "tax_amount": s["tax_amount"],
            "discount_amount": s["discount_amount"],
            "total_amount": s["total_amount"],
            "total_cost": s["total_cost"],
            "payment_method": s["payment_method"],
            "payment_status": s["payment_status"],
        }
        if has_sale_demo:
            payload["is_demo"] = True
        sale_header_payloads.append(payload)

    inserted_sales = _insert_in_chunks(admin_client, "sales", sale_header_payloads, chunk_size=60)
    inv_num_to_id = {row["invoice_number"]: row["id"] for row in inserted_sales}

    sale_item_payloads = []
    for s in dataset["sales"]:
        sale_id = inv_num_to_id.get(s["invoice_number"])
        if not sale_id:
            continue
        for li in s["items"]:
            pid = sku_to_id.get(li["sku"])
            if not pid:
                continue
            sale_item_payloads.append({
                "sale_id": sale_id,
                "product_id": pid,
                "quantity": li["quantity"],
                "unit_price": li["unit_price"],
                "unit_cost": li["unit_cost"],
                "total_price": li["line_total"],
            })

    _insert_in_chunks(admin_client, "sale_items", sale_item_payloads, chunk_size=200)

    # Reconcile ending inventory quantities so DB triggers on purchase_items/sale_items
    # never double-count the pre-computed ending stock values.
    for item in dataset["products"]:
        pid = sku_to_id.get(item["sku"])
        if pid:
            admin_client.table("inventory").update({"quantity": item["stock"]}).eq("product_id", pid).execute()

    return {
        "success": True,
        "mode": "kirana_50d",
        "products_seeded": len(inserted_prods),
        "customers_seeded": len(cust_rows),
        "suppliers_seeded": len(sup_rows),
        "purchases_seeded": len(inserted_pos),
        "sales_seeded": len(inserted_sales),
        "sale_items_seeded": len(sale_item_payloads),
    }


@showcase_bp.route("/status", methods=["GET"])
@require_auth
def get_showcase_status():
    """GET /api/showcase/status — Checks if showcase demo records exist via is_demo or demo SKUs."""
    try:
        admin_client = get_supabase_admin_client()
        demo_count = 0
        if _table_has_column(admin_client, "products", "is_demo"):
            res = admin_client.table("products").select("id", count="exact").eq("is_demo", True).execute()
            demo_count = res.count if res.count is not None else len(res.data or [])
        else:
            res = admin_client.table("products").select("id", count="exact").in_("sku", DEMO_SKUS).execute()
            demo_count = res.count if res.count is not None else len(res.data or [])

        return jsonify({
            "success": True,
            "is_active": demo_count > 0,
            "demo_products_count": demo_count,
        }), 200
    except Exception as e:
        logger.debug("Showcase status check fallback: %s", str(e))
        return jsonify({"success": True, "is_active": False, "demo_products_count": 0}), 200


@showcase_bp.route("/seed", methods=["POST"])
@require_auth
def seed_showcase():
    """POST /api/showcase/seed — Seeds or re-seeds the 50-day kirana shop dataset cleanly into Supabase."""
    try:
        admin_client = get_supabase_admin_client()
        seed_res = _seed_direct_tables(admin_client)
        return jsonify(seed_res), 201
    except Exception as e:
        logger.exception("Failed to seed showcase data: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@showcase_bp.route("/clear", methods=["POST"])
@require_auth
def clear_showcase():
    """POST /api/showcase/clear — Safely deletes ONLY showcase demo records without touching real user data."""
    try:
        admin_client = get_supabase_admin_client()
        cleared_res = _clear_direct_tables(admin_client)
        return jsonify({"success": True, **cleared_res}), 200
    except Exception as e:
        logger.exception("Failed to clear showcase data: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500
