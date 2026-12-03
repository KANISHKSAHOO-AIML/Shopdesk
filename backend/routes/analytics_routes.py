import logging
from flask import Blueprint, request, jsonify
from services.supabase_client import get_supabase_admin_client
from services.ml_forecaster import run_sales_and_demand_forecast
from middleware.auth import require_auth

logger = logging.getLogger(__name__)

analytics_bp = Blueprint("analytics", __name__)


def _fetch_all_rows(admin_client, table_name, columns, order_col=None, desc=False, page_size=1000):
    """Paginates PostgREST queries past the default 1000-row API cap."""
    rows = []
    offset = 0
    while True:
        query = admin_client.table(table_name).select(columns)
        if order_col:
            query = query.order(order_col, desc=desc)
        res = query.range(offset, offset + page_size - 1).execute()
        batch = res.data or []
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size
    return rows


@analytics_bp.route("/insights", methods=["GET"])
@require_auth
def get_ml_insights():
    """
    GET /api/analytics/insights?horizon=7
    Reads historical Sales, Sale_Items, and Inventory from Supabase, checks data
    sufficiency, and trains lightweight pandas + scikit-learn forecasting models.
    Returns an explicit empty/insufficient-data state when history is sparse.
    """
    try:
        horizon = int(request.args.get("horizon", 7))
        admin_client = get_supabase_admin_client()

        sales_rows = _fetch_all_rows(
            admin_client,
            "sales",
            "id, invoice_number, sale_date, total_amount, total_cost, customer_id",
            order_col="sale_date",
            desc=False,
        )

        items_rows = _fetch_all_rows(
            admin_client,
            "sale_items",
            "id, sale_id, product_id, quantity, unit_price, unit_cost, total_price",
            order_col="id",
            desc=False,
        )

        # Fetch inventory joined with products and categories
        inv_rows = []
        try:
            view_res = admin_client.table("inventory_with_products").select("*").execute()
            inv_rows = view_res.data or []
        except Exception:
            raw_inv = admin_client.table("inventory").select("*, products(*, categories(*))").execute()
            for row in (raw_inv.data or []):
                p = row.get("products") or {}
                c = p.get("categories") or {}
                inv_rows.append({
                    "product_id": row.get("product_id"),
                    "product_name": p.get("name"),
                    "sku": p.get("sku"),
                    "category_name": c.get("name"),
                    "category_color": c.get("color"),
                    "quantity": row.get("quantity", 0),
                    "low_stock_threshold": row.get("low_stock_threshold", 10),
                })

        forecast_result = run_sales_and_demand_forecast(
            sales_rows=sales_rows,
            sale_items_rows=items_rows,
            inventory_rows=inv_rows,
            horizon_days=horizon,
        )

        return jsonify(forecast_result), 200
    except Exception as e:
        logger.exception("Analytics/ML insights failed: %s", str(e))
        return jsonify({
            "success": False,
            "error": f"Failed to run analytics & forecasting: {str(e)}"
        }), 500


@analytics_bp.route("/forecast", methods=["POST"])
@require_auth
def run_custom_forecast():
    """
    POST /api/analytics/forecast
    Allows executing the scikit-learn forecaster directly against passed
    transaction arrays (useful when client holds verified Supabase session records).
    """
    try:
        data = request.get_json(silent=True) or {}
        horizon = int(data.get("horizon", 7))
        result = run_sales_and_demand_forecast(
            sales_rows=data.get("sales") or [],
            sale_items_rows=data.get("sale_items") or [],
            inventory_rows=data.get("inventory") or [],
            horizon_days=horizon,
        )
        return jsonify(result), 200
    except Exception as e:
        logger.exception("Custom forecast failed: %s", str(e))
        return jsonify({"success": False, "error": str(e)}), 400
