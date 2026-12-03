import io
import logging
import pandas as pd
from flask import Blueprint, request, jsonify, g, Response
from services.supabase_client import get_supabase_admin_client
from services.ml_forecaster import build_periodic_report
from middleware.auth import require_auth, require_admin

logger = logging.getLogger(__name__)

relationships_bp = Blueprint("relationships", __name__)


# ==============================================================================
# CUSTOMERS CRUD & TRANSACTION HISTORY
# ==============================================================================

@relationships_bp.route("/customers", methods=["GET"])
@require_auth
def list_customers():
    """GET /api/relationships/customers — Lists all registered customers."""
    try:
        admin_client = get_supabase_admin_client()
        search = request.args.get("search", "").strip()
        query = admin_client.table("customers").select("*").order("created_at", desc=True)
        if search:
            query = query.or_(f"name.ilike.%{search}%,email.ilike.%{search}%,phone.ilike.%{search}%")
        res = query.execute()
        return jsonify({"success": True, "data": res.data or []}), 200
    except Exception as e:
        logger.exception("Failed to list customers: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/customers", methods=["POST"])
@require_auth
def create_customer():
    """POST /api/relationships/customers — Creates a new customer."""
    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    if not name:
        return jsonify({"success": False, "error": "Customer name is required."}), 400

    payload = {
        "name": name,
        "email": str(data.get("email") or "").strip() or None,
        "phone": str(data.get("phone") or "").strip() or None,
        "address": str(data.get("address") or "").strip() or None,
        "city": str(data.get("city") or "").strip() or None,
        "tax_id": str(data.get("tax_id") or "").strip() or None,
        "notes": str(data.get("notes") or "").strip() or None,
        "created_by": g.user.get("id"),
    }

    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("customers").insert(payload).execute()
        return jsonify({"success": True, "data": res.data[0] if res.data else payload}), 201
    except Exception as e:
        logger.exception("Failed to create customer: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/customers/<int:customer_id>", methods=["PUT"])
@require_auth
def update_customer(customer_id: int):
    """PUT /api/relationships/customers/:id — Updates an existing customer."""
    data = request.get_json(silent=True) or {}
    allowed = ["name", "email", "phone", "address", "city", "tax_id", "notes"]
    update_fields = {}
    for k in allowed:
        if k in data:
            val = str(data[k] or "").strip()
            if k == "name" and not val:
                return jsonify({"success": False, "error": "Customer name cannot be empty."}), 400
            update_fields[k] = val or None

    if not update_fields:
        return jsonify({"success": False, "error": "No valid update fields provided."}), 400

    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("customers").update(update_fields).eq("id", customer_id).execute()
        if not res.data:
            return jsonify({"success": False, "error": "Customer not found."}), 404
        return jsonify({"success": True, "data": res.data[0]}), 200
    except Exception as e:
        logger.exception("Failed to update customer %s: %s", customer_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/customers/<int:customer_id>", methods=["DELETE"])
@require_admin
def delete_customer(customer_id: int):
    """DELETE /api/relationships/customers/:id — Removes customer (Admin only)."""
    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("customers").delete().eq("id", customer_id).execute()
        if not res.data:
            return jsonify({"success": False, "error": "Customer not found."}), 404
        return jsonify({"success": True, "message": "Customer deleted successfully."}), 200
    except Exception as e:
        logger.exception("Failed to delete customer %s: %s", customer_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/customers/<int:customer_id>/history", methods=["GET"])
@require_auth
def customer_history(customer_id: int):
    """GET /api/relationships/customers/:id/history — Full purchase history for customer."""
    try:
        admin_client = get_supabase_admin_client()
        sales_res = (
            admin_client.table("sales")
            .select("*, sale_items(*, products(id, name, sku))")
            .eq("customer_id", customer_id)
            .order("sale_date", desc=True)
            .execute()
        )
        rows = sales_res.data or []
        total_spent = round(sum(float(r.get("total_amount") or 0) for r in rows), 2)
        return jsonify({
            "success": True,
            "data": rows,
            "summary": {"order_count": len(rows), "total_spent": total_spent},
        }), 200
    except Exception as e:
        logger.exception("Failed to fetch customer %s history: %s", customer_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


# ==============================================================================
# SUPPLIERS CRUD & PURCHASE HISTORY
# ==============================================================================

@relationships_bp.route("/suppliers", methods=["GET"])
@require_auth
def list_suppliers():
    """GET /api/relationships/suppliers — Lists all registered suppliers."""
    try:
        admin_client = get_supabase_admin_client()
        search = request.args.get("search", "").strip()
        query = admin_client.table("suppliers").select("*").order("created_at", desc=True)
        if search:
            query = query.or_(f"name.ilike.%{search}%,contact_person.ilike.%{search}%,email.ilike.%{search}%,phone.ilike.%{search}%")
        res = query.execute()
        return jsonify({"success": True, "data": res.data or []}), 200
    except Exception as e:
        logger.exception("Failed to list suppliers: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/suppliers", methods=["POST"])
@require_auth
def create_supplier():
    """POST /api/relationships/suppliers — Creates a new supplier."""
    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    if not name:
        return jsonify({"success": False, "error": "Supplier company/vendor name is required."}), 400

    payload = {
        "name": name,
        "contact_person": str(data.get("contact_person") or "").strip() or None,
        "email": str(data.get("email") or "").strip() or None,
        "phone": str(data.get("phone") or "").strip() or None,
        "address": str(data.get("address") or "").strip() or None,
        "city": str(data.get("city") or "").strip() or None,
        "tax_id": str(data.get("tax_id") or "").strip() or None,
        "payment_terms": str(data.get("payment_terms") or "Net 30").strip(),
        "notes": str(data.get("notes") or "").strip() or None,
        "created_by": g.user.get("id"),
    }

    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("suppliers").insert(payload).execute()
        return jsonify({"success": True, "data": res.data[0] if res.data else payload}), 201
    except Exception as e:
        logger.exception("Failed to create supplier: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/suppliers/<int:supplier_id>", methods=["PUT"])
@require_auth
def update_supplier(supplier_id: int):
    """PUT /api/relationships/suppliers/:id — Updates an existing supplier."""
    data = request.get_json(silent=True) or {}
    allowed = ["name", "contact_person", "email", "phone", "address", "city", "tax_id", "payment_terms", "notes"]
    update_fields = {}
    for k in allowed:
        if k in data:
            val = str(data[k] or "").strip()
            if k == "name" and not val:
                return jsonify({"success": False, "error": "Supplier name cannot be empty."}), 400
            update_fields[k] = val or None

    if not update_fields:
        return jsonify({"success": False, "error": "No valid update fields provided."}), 400

    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("suppliers").update(update_fields).eq("id", supplier_id).execute()
        if not res.data:
            return jsonify({"success": False, "error": "Supplier not found."}), 404
        return jsonify({"success": True, "data": res.data[0]}), 200
    except Exception as e:
        logger.exception("Failed to update supplier %s: %s", supplier_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/suppliers/<int:supplier_id>", methods=["DELETE"])
@require_admin
def delete_supplier(supplier_id: int):
    """DELETE /api/relationships/suppliers/:id — Removes supplier (Admin only)."""
    try:
        admin_client = get_supabase_admin_client()
        res = admin_client.table("suppliers").delete().eq("id", supplier_id).execute()
        if not res.data:
            return jsonify({"success": False, "error": "Supplier not found."}), 404
        return jsonify({"success": True, "message": "Supplier deleted successfully."}), 200
    except Exception as e:
        logger.exception("Failed to delete supplier %s: %s", supplier_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


@relationships_bp.route("/suppliers/<int:supplier_id>/history", methods=["GET"])
@require_auth
def supplier_history(supplier_id: int):
    """GET /api/relationships/suppliers/:id/history — Full purchase order history for supplier."""
    try:
        admin_client = get_supabase_admin_client()
        purch_res = (
            admin_client.table("purchases")
            .select("*, purchase_items(*, products(id, name, sku))")
            .eq("supplier_id", supplier_id)
            .order("purchase_date", desc=True)
            .execute()
        )
        rows = purch_res.data or []
        total_purchased = round(sum(float(r.get("total_amount") or 0) for r in rows), 2)
        return jsonify({
            "success": True,
            "data": rows,
            "summary": {"order_count": len(rows), "total_purchased": total_purchased},
        }), 200
    except Exception as e:
        logger.exception("Failed to fetch supplier %s history: %s", supplier_id, str(e))
        return jsonify({"success": False, "error": str(e)}), 500


# ==============================================================================
# PERIODIC FINANCIAL REPORTS (DAILY, MONTHLY, YEARLY + CSV EXPORT)
# ==============================================================================

@relationships_bp.route("/reports", methods=["GET"])
@require_auth
def periodic_reports():
    """
    GET /api/relationships/reports?granularity=daily|monthly|yearly&start_date=...&end_date=...
    Generates real Daily/Monthly/Yearly reports from user-recorded sales & purchases.
    """
    try:
        granularity = request.args.get("granularity", "daily").strip().lower()
        start_date = request.args.get("start_date", "").strip() or None
        end_date = request.args.get("end_date", "").strip() or None
        export_format = request.args.get("format", "json").strip().lower()

        admin_client = get_supabase_admin_client()
        sales_res = admin_client.table("sales").select("id, invoice_number, sale_date, total_amount, total_cost, customer_id").execute()
        purch_res = admin_client.table("purchases").select("id, purchase_number, purchase_date, total_amount, status, supplier_id").execute()

        report = build_periodic_report(
            sales_rows=sales_res.data or [],
            purchases_rows=purch_res.data or [],
            granularity=granularity,
            start_date=start_date,
            end_date=end_date,
        )

        if export_format == "csv":
            periods = report.get("periods") or []
            df = pd.DataFrame(periods) if periods else pd.DataFrame(columns=[
                "period", "sales_count", "sales_revenue", "cogs", "gross_profit", "purchase_count", "purchase_spend", "net_cash_flow"
            ])
            buf = io.StringIO()
            df.to_csv(buf, index=False)
            return Response(
                buf.getvalue(),
                mimetype="text/csv",
                headers={"Content-Disposition": f"attachment; filename=nexus_{granularity}_report.csv"},
            )

        return jsonify({"success": True, **report}), 200
    except Exception as e:
        logger.exception("Failed to generate periodic report: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to generate report: {str(e)}"}), 500
