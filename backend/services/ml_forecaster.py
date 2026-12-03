import logging
from datetime import timedelta
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger(__name__)

MIN_SALES_FOR_ML = 3
MIN_DISTINCT_DAYS_FOR_ML = 2

FEATURE_COLUMNS = [
    "day_idx",
    "dow",
    "is_weekend",
    "is_friday",
    "sin_dow",
    "cos_dow",
    "sin_dow2",
    "cos_dow2",
    "is_early_month",
    "dom_sin",
    "dom_cos",
    "lag_1",
    "lag_2",
    "lag_7",
    "lag_14",
    "roll_mean_7",
    "roll_std_7",
    "roll_min_7",
    "roll_max_7",
    "roll_mean_14",
    "roll_std_14",
    "roll_min_14",
    "roll_max_14",
]

FEATURE_LABELS = {
    "day_idx": "Long-Term Growth Trend",
    "dow": "Day of Week Index",
    "is_weekend": "Weekend Traffic Spike",
    "is_friday": "Pre-Weekend Surge (Fri)",
    "sin_dow": "Weekly Cycle (sin)",
    "cos_dow": "Weekly Cycle (cos)",
    "sin_dow2": "Mid-Week Harmonic (sin)",
    "cos_dow2": "Mid-Week Harmonic (cos)",
    "is_early_month": "Early-Month Restock Bump",
    "dom_sin": "Monthly Cycle (sin)",
    "dom_cos": "Monthly Cycle (cos)",
    "lag_1": "1-Day Lag",
    "lag_2": "2-Day Lag",
    "lag_7": "7-Day Same-Weekday Lag",
    "lag_14": "14-Day Biweekly Lag",
    "roll_mean_7": "7-Day Rolling Mean",
    "roll_std_7": "7-Day Rolling Volatility",
    "roll_min_7": "7-Day Rolling Floor",
    "roll_max_7": "7-Day Rolling Peak",
    "roll_mean_14": "14-Day Rolling Mean",
    "roll_std_14": "14-Day Rolling Volatility",
    "roll_min_14": "14-Day Rolling Floor",
    "roll_max_14": "14-Day Rolling Peak",
}


def _parse_utc_dates(series: pd.Series) -> pd.Series:
    """Normalizes mixed-precision ISO timestamp strings into timezone-naive normalized dates."""
    parsed = pd.to_datetime(series, utc=True, format="mixed", errors="coerce")
    return parsed.dt.tz_convert(None).dt.normalize()


def build_periodic_report(
    sales_rows: List[Dict[str, Any]],
    purchases_rows: List[Dict[str, Any]],
    granularity: str = "daily",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Aggregates real user-entered sales and purchases into Daily, Monthly, or Yearly
    financial reports using pandas. Returns an empty structure when no records exist.
    """
    granularity = (granularity or "daily").lower()
    if granularity not in ("daily", "monthly", "yearly"):
        granularity = "daily"

    freq_map = {"daily": "%Y-%m-%d", "monthly": "%Y-%m", "yearly": "%Y"}
    fmt = freq_map[granularity]

    sales_df = pd.DataFrame(sales_rows or [])
    purchases_df = pd.DataFrame(purchases_rows or [])

    if not sales_df.empty and "sale_date" in sales_df.columns:
        sales_df["date"] = _parse_utc_dates(sales_df["sale_date"])
        sales_df = sales_df.dropna(subset=["date"])
    else:
        sales_df = pd.DataFrame(columns=["date", "total_amount", "total_cost"])

    if not purchases_df.empty and "purchase_date" in purchases_df.columns:
        purchases_df["date"] = _parse_utc_dates(purchases_df["purchase_date"])
        purchases_df = purchases_df.dropna(subset=["date"])
    else:
        purchases_df = pd.DataFrame(columns=["date", "total_amount", "status"])

    if not purchases_df.empty and "status" in purchases_df.columns:
        purchases_df = purchases_df[purchases_df["status"] != "cancelled"]

    start_dt = pd.to_datetime(start_date, errors="coerce") if start_date else None
    end_dt = pd.to_datetime(end_date, errors="coerce") if end_date else None

    if start_dt is not None and not pd.isna(start_dt):
        if not sales_df.empty:
            sales_df = sales_df[sales_df["date"] >= start_dt.normalize()]
        if not purchases_df.empty:
            purchases_df = purchases_df[purchases_df["date"] >= start_dt.normalize()]

    if end_dt is not None and not pd.isna(end_dt):
        if not sales_df.empty:
            sales_df = sales_df[sales_df["date"] <= end_dt.normalize()]
        if not purchases_df.empty:
            purchases_df = purchases_df[purchases_df["date"] <= end_dt.normalize()]

    if sales_df.empty and purchases_df.empty:
        return {
            "has_data": False,
            "granularity": granularity,
            "periods": [],
            "summary": {
                "total_sales_revenue": 0.0,
                "total_cogs": 0.0,
                "total_gross_profit": 0.0,
                "gross_margin_pct": 0.0,
                "total_purchase_spend": 0.0,
                "net_cash_flow": 0.0,
                "sales_count": 0,
                "purchases_count": 0,
            },
        }

    if not sales_df.empty:
        sales_df["period"] = sales_df["date"].dt.strftime(fmt)
        sales_df["total_amount"] = _num_col(sales_df, "total_amount", default=0.0)
        sales_df["total_cost"] = _num_col(sales_df, "total_cost", default=0.0)
        sales_agg = (
            sales_df.groupby("period", as_index=False)
            .agg(
                sales_count=("total_amount", "count"),
                sales_revenue=("total_amount", "sum"),
                cogs=("total_cost", "sum"),
            )
        )
    else:
        sales_agg = pd.DataFrame(columns=["period", "sales_count", "sales_revenue", "cogs"])

    if not purchases_df.empty:
        purchases_df["period"] = purchases_df["date"].dt.strftime(fmt)
        purchases_df["total_amount"] = _num_col(purchases_df, "total_amount", default=0.0)
        purch_agg = (
            purchases_df.groupby("period", as_index=False)
            .agg(
                purchase_count=("total_amount", "count"),
                purchase_spend=("total_amount", "sum"),
            )
        )
    else:
        purch_agg = pd.DataFrame(columns=["period", "purchase_count", "purchase_spend"])

    merged = pd.merge(sales_agg, purch_agg, on="period", how="outer").fillna(0)
    merged["sales_count"] = merged["sales_count"].astype(int)
    merged["purchase_count"] = merged["purchase_count"].astype(int)
    merged["sales_revenue"] = merged["sales_revenue"].astype(float).round(2)
    merged["cogs"] = merged["cogs"].astype(float).round(2)
    merged["purchase_spend"] = merged["purchase_spend"].astype(float).round(2)
    merged["gross_profit"] = (merged["sales_revenue"] - merged["cogs"]).round(2)
    merged["net_cash_flow"] = (merged["sales_revenue"] - merged["purchase_spend"]).round(2)
    merged = merged.sort_values("period", ascending=True)

    total_rev = round(float(merged["sales_revenue"].sum()), 2)
    total_cogs = round(float(merged["cogs"].sum()), 2)
    total_profit = round(total_rev - total_cogs, 2)
    total_spend = round(float(merged["purchase_spend"].sum()), 2)
    margin_pct = round((total_profit / total_rev) * 100.0, 2) if total_rev > 0 else 0.0

    return {
        "has_data": True,
        "granularity": granularity,
        "periods": merged.to_dict(orient="records"),
        "summary": {
            "total_sales_revenue": total_rev,
            "total_cogs": total_cogs,
            "total_gross_profit": total_profit,
            "gross_margin_pct": margin_pct,
            "total_purchase_spend": total_spend,
            "net_cash_flow": round(total_rev - total_spend, 2),
            "sales_count": int(merged["sales_count"].sum()),
            "purchases_count": int(merged["purchase_count"].sum()),
        },
    }


def _calendar_feature_dict(dt: pd.Timestamp, origin: pd.Timestamp) -> Dict[str, float]:
    day_idx = float((dt - origin).days)
    dow = float(dt.dayofweek)
    dom = float(dt.day)
    return {
        "day_idx": day_idx,
        "dow": dow,
        "is_weekend": 1.0 if dow >= 5 else 0.0,
        "is_friday": 1.0 if dow == 4 else 0.0,
        "sin_dow": float(np.sin(2.0 * np.pi * dow / 7.0)),
        "cos_dow": float(np.cos(2.0 * np.pi * dow / 7.0)),
        "sin_dow2": float(np.sin(4.0 * np.pi * dow / 7.0)),
        "cos_dow2": float(np.cos(4.0 * np.pi * dow / 7.0)),
        "is_early_month": 1.0 if dom <= 6 else 0.0,
        "dom_sin": float(np.sin(2.0 * np.pi * (dom - 1.0) / 31.0)),
        "dom_cos": float(np.cos(2.0 * np.pi * (dom - 1.0) / 31.0)),
    }


def _build_series_feature_df(series: pd.Series, origin: pd.Timestamp) -> pd.DataFrame:
    """
    Engineers causal lag (1D, 2D, 7D, 14D), rolling statistics (7D/14D mean/std/min/max),
    trend, and weekday/monthly seasonality features via pandas.
    """
    s = pd.Series(series.values, index=series.index, dtype=float)
    df = pd.DataFrame(
        [_calendar_feature_dict(dt, origin) for dt in s.index],
        index=s.index,
    )

    shifted = s.shift(1)
    df["lag_1"] = s.shift(1)
    df["lag_2"] = s.shift(2)
    df["lag_7"] = s.shift(7)
    df["lag_14"] = s.shift(14)

    r7 = shifted.rolling(window=7, min_periods=1)
    r14 = shifted.rolling(window=14, min_periods=1)

    df["roll_mean_7"] = r7.mean()
    df["roll_std_7"] = r7.std().fillna(0.0)
    df["roll_min_7"] = r7.min()
    df["roll_max_7"] = r7.max()

    df["roll_mean_14"] = r14.mean()
    df["roll_std_14"] = r14.std().fillna(0.0)
    df["roll_min_14"] = r14.min()
    df["roll_max_14"] = r14.max()

    return df[FEATURE_COLUMNS]


def _single_step_feature_row(
    future_dt: pd.Timestamp,
    origin: pd.Timestamp,
    history_vals: List[float],
) -> np.ndarray:
    """Computes a single future feature vector causally from trailing history buffer."""
    cal = _calendar_feature_dict(future_dt, origin)
    n = len(history_vals)

    def _lag(k: int) -> float:
        return float(history_vals[-k]) if n >= k else float("nan")

    w7 = history_vals[-7:] if n > 0 else [0.0]
    w14 = history_vals[-14:] if n > 0 else [0.0]

    row = dict(cal)
    row["lag_1"] = _lag(1)
    row["lag_2"] = _lag(2)
    row["lag_7"] = _lag(7)
    row["lag_14"] = _lag(14)
    row["roll_mean_7"] = float(np.mean(w7))
    row["roll_std_7"] = float(np.std(w7, ddof=1)) if len(w7) > 1 else 0.0
    row["roll_min_7"] = float(np.min(w7))
    row["roll_max_7"] = float(np.max(w7))
    row["roll_mean_14"] = float(np.mean(w14))
    row["roll_std_14"] = float(np.std(w14, ddof=1)) if len(w14) > 1 else 0.0
    row["roll_min_14"] = float(np.min(w14))
    row["roll_max_14"] = float(np.max(w14))

    return np.array([[row[col] for col in FEATURE_COLUMNS]], dtype=float)


def _make_candidate_pipelines() -> List[Tuple[str, Any]]:
    return [
        (
            "Gradient Boosting",
            Pipeline([
                ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
                (
                    "model",
                    GradientBoostingRegressor(
                        n_estimators=120,
                        learning_rate=0.06,
                        max_depth=3,
                        subsample=0.9,
                        random_state=42,
                    ),
                ),
            ]),
        ),
        (
            "Random Forest",
            Pipeline([
                ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
                (
                    "model",
                    RandomForestRegressor(
                        n_estimators=120,
                        max_depth=6,
                        min_samples_leaf=2,
                        random_state=42,
                    ),
                ),
            ]),
        ),
        (
            "Ridge Regression",
            Pipeline([
                ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
                ("scaler", StandardScaler()),
                ("model", Ridge(alpha=2.0)),
            ]),
        ),
    ]


def _extract_feature_signals(fitted_pipe: Pipeline, top_k: int = 8) -> List[Dict[str, Any]]:
    model = fitted_pipe.named_steps.get("model")
    raw_weights = None
    if hasattr(model, "feature_importances_"):
        raw_weights = np.abs(np.asarray(model.feature_importances_, dtype=float))
    elif hasattr(model, "coef_"):
        raw_weights = np.abs(np.asarray(model.coef_, dtype=float)).ravel()

    if raw_weights is None or len(raw_weights) != len(FEATURE_COLUMNS):
        return []

    total = float(np.sum(raw_weights))
    if total <= 1e-12:
        return []

    pairs = sorted(
        zip(FEATURE_COLUMNS, raw_weights / total),
        key=lambda x: x[1],
        reverse=True,
    )
    return [
        {
            "feature": col,
            "label": FEATURE_LABELS.get(col, col),
            "importance_pct": round(float(weight * 100.0), 1),
        }
        for col, weight in pairs[:top_k]
    ]


def _evaluate_and_fit_series(
    series: pd.Series,
    origin: pd.Timestamp,
) -> Dict[str, Any]:
    """
    Runs time-series aware cross-validation (TimeSeriesSplit when len >= 14,
    or chronological holdout / in-sample fit on short windows) across Ridge,
    RandomForestRegressor, and GradientBoostingRegressor, selecting the lowest-RMSE model.
    """
    X_df = _build_series_feature_df(series, origin)
    X_vals = X_df.values
    y_vals = series.values.astype(float)
    n = len(y_vals)

    candidates = _make_candidate_pipelines()
    results = []

    if n >= 14:
        n_splits = min(4, max(2, n // 10))
        tscv = TimeSeriesSplit(n_splits=n_splits)
        validation_method = f"TimeSeriesSplit ({n_splits}-Fold Walk-Forward CV)"

        for name, pipe in candidates:
            y_true_all: List[float] = []
            y_pred_all: List[float] = []
            for train_idx, val_idx in tscv.split(X_vals):
                if len(train_idx) < 5 or len(val_idx) == 0:
                    continue
                fold_pipe = Pipeline(pipe.steps) if False else _clone_pipeline(name)
                fold_pipe.fit(X_vals[train_idx], y_vals[train_idx])
                preds = np.maximum(0.0, fold_pipe.predict(X_vals[val_idx]))
                y_true_all.extend(y_vals[val_idx].tolist())
                y_pred_all.extend(preds.tolist())

            if y_true_all:
                yt = np.asarray(y_true_all, dtype=float)
                yp = np.asarray(y_pred_all, dtype=float)
                mae = float(mean_absolute_error(yt, yp))
                rmse = float(np.sqrt(mean_squared_error(yt, yp)))
                r2 = float(r2_score(yt, yp)) if np.var(yt) > 1e-9 else 0.0
                r2 = max(-1.0, min(1.0, r2))
            else:
                mae, rmse, r2 = 0.0, 0.0, 0.0

            results.append({
                "model": name,
                "mae": round(mae, 2),
                "rmse": round(rmse, 2),
                "r2": round(r2, 3),
                "selected": False,
            })
    else:
        validation_method = "Chronological Holdout (Short Window)"
        split_idx = max(2, int(n * 0.7)) if n >= 4 else n
        eval_candidates = [candidates[-1]] if n < 6 else candidates
        for name, _ in eval_candidates:
            pipe = _clone_pipeline(name)
            if split_idx < n:
                pipe.fit(X_vals[:split_idx], y_vals[:split_idx])
                yp = np.maximum(0.0, pipe.predict(X_vals[split_idx:]))
                yt = y_vals[split_idx:]
            else:
                pipe.fit(X_vals, y_vals)
                yp = np.maximum(0.0, pipe.predict(X_vals))
                yt = y_vals
            mae = float(mean_absolute_error(yt, yp))
            rmse = float(np.sqrt(mean_squared_error(yt, yp)))
            r2 = float(r2_score(yt, yp)) if len(yt) > 1 and np.var(yt) > 1e-9 else 0.0
            r2 = max(-1.0, min(1.0, r2))
            results.append({
                "model": name,
                "mae": round(mae, 2),
                "rmse": round(rmse, 2),
                "r2": round(r2, 3),
                "selected": False,
            })

    results.sort(key=lambda r: (r["rmse"], r["mae"]))
    best_entry = results[0]
    best_entry["selected"] = True

    final_pipe = _clone_pipeline(best_entry["model"])
    final_pipe.fit(X_vals, y_vals)

    in_sample_pred = np.maximum(0.0, final_pipe.predict(X_vals))
    residual_std = float(np.std(y_vals - in_sample_pred)) if n > 1 else 0.0

    return {
        "pipeline": final_pipe,
        "best_model_name": best_entry["model"],
        "mae": best_entry["mae"],
        "rmse": best_entry["rmse"],
        "r2": best_entry["r2"],
        "residual_std": residual_std,
        "validation_method": validation_method,
        "model_comparison": results,
        "feature_signals": _extract_feature_signals(final_pipe),
    }


def _clone_pipeline(model_name: str) -> Pipeline:
    for name, pipe in _make_candidate_pipelines():
        if name == model_name:
            return pipe
    return _make_candidate_pipelines()[-1][1]


def _recursive_forecast(
    fitted_pipe: Pipeline,
    series: pd.Series,
    origin: pd.Timestamp,
    steps: int = 30,
) -> List[float]:
    history = series.values.astype(float).tolist()
    last_date = series.index.max()
    preds: List[float] = []

    for i in range(steps):
        f_date = last_date + timedelta(days=i + 1)
        x_row = _single_step_feature_row(f_date, origin, history)
        y_hat = float(max(0.0, fitted_pipe.predict(x_row)[0]))
        preds.append(y_hat)
        history.append(y_hat)

    return preds


def run_sales_and_demand_forecast(
    sales_rows: List[Dict[str, Any]],
    sale_items_rows: List[Dict[str, Any]],
    inventory_rows: List[Dict[str, Any]],
    horizon_days: int = 7,
) -> Dict[str, Any]:
    """
    Runs thorough pandas feature engineering + TimeSeriesSplit scikit-learn model
    selection and multi-horizon (7D / 14D / 30D) shop revenue & SKU demand forecasting.
    Performs strict sufficiency validation so sparse/cleared shops never show fake data.
    """
    horizon_days = max(3, min(30, int(horizon_days or 7)))

    sales_df = pd.DataFrame(sales_rows or [])
    items_df = pd.DataFrame(sale_items_rows or [])
    inv_df = pd.DataFrame(inventory_rows or [])

    if sales_df.empty or "sale_date" not in sales_df.columns:
        return _insufficient_response(
            sales_count=0,
            distinct_days=0,
            summary=_zero_summary(inv_df),
            historical_series=[],
            category_breakdown=[],
        )

    sales_df["date"] = _parse_utc_dates(sales_df["sale_date"])
    sales_df = sales_df.dropna(subset=["date"])
    sales_df["total_amount"] = _num_col(sales_df, "total_amount", default=0.0)
    sales_df["total_cost"] = _num_col(sales_df, "total_cost", default=0.0)
    sales_df["profit"] = sales_df["total_amount"] - sales_df["total_cost"]

    sales_count = int(len(sales_df))
    distinct_days = int(sales_df["date"].nunique())

    observed_revenue = round(float(sales_df["total_amount"].sum()), 2)
    observed_cost = round(float(sales_df["total_cost"].sum()), 2)
    observed_profit = round(observed_revenue - observed_cost, 2)
    observed_units = 0

    units_by_sale_id: Dict[Any, int] = {}
    if not items_df.empty and "quantity" in items_df.columns:
        items_df["quantity"] = pd.to_numeric(items_df["quantity"], errors="coerce").fillna(0).astype(int)
        observed_units = int(items_df["quantity"].sum())
        if "sale_id" in items_df.columns:
            units_by_sale_id = items_df.groupby("sale_id")["quantity"].sum().to_dict()

    if "id" in sales_df.columns and units_by_sale_id:
        sales_df["units"] = sales_df["id"].map(units_by_sale_id).fillna(0).astype(int)
    else:
        sales_df["units"] = 0

    summary = _zero_summary(inv_df)
    summary.update({
        "total_orders": sales_count,
        "total_units_sold": observed_units,
        "total_revenue": observed_revenue,
        "total_cogs": observed_cost,
        "total_profit": observed_profit,
        "profit_margin_pct": round((observed_profit / observed_revenue) * 100.0, 2) if observed_revenue > 0 else 0.0,
        "avg_order_value": round(observed_revenue / sales_count, 2) if sales_count > 0 else 0.0,
    })

    daily_obs = (
        sales_df.groupby("date", as_index=False)
        .agg(
            revenue=("total_amount", "sum"),
            profit=("profit", "sum"),
            orders=("total_amount", "count"),
            units=("units", "sum"),
        )
        .sort_values("date")
    )

    historical_series = [
        {
            "date": row["date"].strftime("%Y-%m-%d"),
            "revenue": round(float(row["revenue"]), 2),
            "profit": round(float(row["profit"]), 2),
            "orders": int(row["orders"]),
            "units": int(row["units"]),
        }
        for _, row in daily_obs.iterrows()
    ]

    category_breakdown = _compute_category_breakdown(items_df, inv_df)

    if sales_count < MIN_SALES_FOR_ML or distinct_days < MIN_DISTINCT_DAYS_FOR_ML:
        return _insufficient_response(
            sales_count=sales_count,
            distinct_days=distinct_days,
            summary=summary,
            historical_series=historical_series,
            category_breakdown=category_breakdown,
        )

    date_span = pd.date_range(daily_obs["date"].min(), daily_obs["date"].max(), freq="D")
    ts_df = daily_obs.set_index("date").reindex(date_span, fill_value=0.0)
    origin = ts_df.index.min()

    # Train & TimeSeriesSplit-evaluate Revenue, Profit, and Daily Unit Volume models
    rev_fit = _evaluate_and_fit_series(ts_df["revenue"], origin)
    prof_fit = _evaluate_and_fit_series(ts_df["profit"], origin)
    unit_fit = _evaluate_and_fit_series(ts_df["units"], origin) if float(ts_df["units"].sum()) > 0 else None

    max_horizon = max(30, horizon_days)
    pred_rev_30 = _recursive_forecast(rev_fit["pipeline"], ts_df["revenue"], origin, steps=max_horizon)
    pred_prof_30 = _recursive_forecast(prof_fit["pipeline"], ts_df["profit"], origin, steps=max_horizon)
    pred_units_30 = (
        _recursive_forecast(unit_fit["pipeline"], ts_df["units"], origin, steps=max_horizon)
        if unit_fit is not None
        else [0.0] * max_horizon
    )

    last_date = ts_df.index.max()
    rev_std = max(rev_fit["residual_std"], rev_fit["rmse"] * 0.65)
    full_forecast_series = []
    for i in range(max_horizon):
        f_date = last_date + timedelta(days=i + 1)
        rev_val = round(float(pred_rev_30[i]), 2)
        prof_val = round(float(min(rev_val, max(0.0, pred_prof_30[i]))), 2)
        margin_band = 1.28 * rev_std * (1.0 + 0.015 * i)
        full_forecast_series.append({
            "date": f_date.strftime("%Y-%m-%d"),
            "predicted_revenue": rev_val,
            "predicted_profit": prof_val,
            "predicted_units": int(round(max(0.0, pred_units_30[i]))),
            "confidence_lower": round(max(0.0, rev_val - margin_band), 2),
            "confidence_upper": round(rev_val + margin_band, 2),
        })

    forecast_series = full_forecast_series[:horizon_days]
    predicted_total_rev = round(sum(p["predicted_revenue"] for p in forecast_series), 2)
    predicted_total_prof = round(sum(p["predicted_profit"] for p in forecast_series), 2)
    predicted_total_units = int(sum(p["predicted_units"] for p in forecast_series))

    horizons_summary = {}
    for h_key in (7, 14, 30):
        slice_h = full_forecast_series[:h_key]
        horizons_summary[f"{h_key}d"] = {
            "days": h_key,
            "predicted_revenue": round(sum(p["predicted_revenue"] for p in slice_h), 2),
            "predicted_profit": round(sum(p["predicted_profit"] for p in slice_h), 2),
            "predicted_units": int(sum(p["predicted_units"] for p in slice_h)),
        }

    # Trend comparison (recent quarter vs prior baseline)
    split_win = max(1, min(7, len(ts_df) // 2))
    first_avg = float(ts_df["revenue"].iloc[:-split_win].mean()) if len(ts_df) > split_win else float(ts_df["revenue"].mean())
    second_avg = float(ts_df["revenue"].iloc[-split_win:].mean())
    trend_direction = "stable"
    if second_avg > first_avg * 1.05:
        trend_direction = "growing"
    elif second_avg < first_avg * 0.95:
        trend_direction = "declining"

    product_forecasts = _forecast_per_product(
        sales_df=sales_df,
        items_df=items_df,
        inv_df=inv_df,
        date_span=date_span,
        horizon_days=horizon_days,
    )

    at_risk_7d = sum(1 for pf in product_forecasts if pf.get("stockout_risk_7d"))
    at_risk_14d = sum(1 for pf in product_forecasts if pf.get("stockout_risk_14d"))

    summary["predicted_revenue_horizon"] = predicted_total_rev
    summary["predicted_profit_horizon"] = predicted_total_prof
    summary["predicted_units_horizon"] = predicted_total_units
    summary["forecast_horizon_days"] = horizon_days
    summary["trend_direction"] = trend_direction
    summary["model_r2"] = rev_fit["r2"]
    summary["model_mae"] = rev_fit["mae"]
    summary["model_rmse"] = rev_fit["rmse"]
    summary["best_model_name"] = rev_fit["best_model_name"]
    summary["at_risk_7d_count"] = at_risk_7d
    summary["at_risk_14d_count"] = at_risk_14d

    return {
        "success": True,
        "sufficient_data": True,
        "data_status": {
            "sales_count": sales_count,
            "distinct_days": distinct_days,
            "min_required_sales": MIN_SALES_FOR_ML,
            "min_required_days": MIN_DISTINCT_DAYS_FOR_ML,
            "training_days": int(len(date_span)),
            "engineered_features": len(FEATURE_COLUMNS),
            "validation_method": rev_fit["validation_method"],
            "best_model_name": rev_fit["best_model_name"],
            "message": f"{rev_fit['best_model_name']} trained on {sales_count} real sales across {len(date_span)} days ({len(FEATURE_COLUMNS)} pandas features).",
            "model_type": f"{rev_fit['best_model_name']} • {rev_fit['validation_method']} (scikit-learn)",
        },
        "summary": summary,
        "model_comparison": rev_fit["model_comparison"],
        "feature_signals": rev_fit["feature_signals"],
        "horizons_summary": horizons_summary,
        "historical_series": historical_series,
        "forecast_series": forecast_series,
        "product_forecasts": product_forecasts,
        "category_breakdown": category_breakdown,
    }


def _num_col(
    df: pd.DataFrame,
    col: str,
    fallback: Optional[str] = None,
    default: float = 0.0,
) -> pd.Series:
    """Safely extracts a numeric DataFrame column with optional fallback and zero-Series default."""
    if col in df.columns:
        series = df[col]
    elif fallback and fallback in df.columns:
        series = df[fallback]
    else:
        return pd.Series(default, index=df.index, dtype=float)
    return pd.to_numeric(series, errors="coerce").fillna(default)


def _zero_summary(inv_df: pd.DataFrame) -> Dict[str, Any]:
    total_skus = int(len(inv_df)) if not inv_df.empty else 0
    low_stock_skus = 0
    if not inv_df.empty and {"quantity", "low_stock_threshold"}.issubset(inv_df.columns):
        qty_s = pd.to_numeric(inv_df["quantity"], errors="coerce").fillna(0)
        th_s = pd.to_numeric(inv_df["low_stock_threshold"], errors="coerce").fillna(10)
        low_stock_skus = int((qty_s <= th_s).sum())

    return {
        "total_orders": 0,
        "total_units_sold": 0,
        "total_revenue": 0.0,
        "total_cogs": 0.0,
        "total_profit": 0.0,
        "profit_margin_pct": 0.0,
        "avg_order_value": 0.0,
        "total_skus": total_skus,
        "at_risk_skus": low_stock_skus,
        "predicted_revenue_horizon": 0.0,
        "predicted_profit_horizon": 0.0,
        "predicted_units_horizon": 0,
        "forecast_horizon_days": 7,
        "trend_direction": "insufficient_data",
        "model_r2": None,
        "model_mae": None,
        "model_rmse": None,
        "best_model_name": None,
        "at_risk_7d_count": 0,
        "at_risk_14d_count": 0,
    }


def _insufficient_response(
    sales_count: int,
    distinct_days: int,
    summary: Dict[str, Any],
    historical_series: List[Dict[str, Any]],
    category_breakdown: List[Dict[str, Any]],
) -> Dict[str, Any]:
    return {
        "success": True,
        "sufficient_data": False,
        "data_status": {
            "sales_count": sales_count,
            "distinct_days": distinct_days,
            "min_required_sales": MIN_SALES_FOR_ML,
            "min_required_days": MIN_DISTINCT_DAYS_FOR_ML,
            "training_days": distinct_days,
            "engineered_features": len(FEATURE_COLUMNS),
            "validation_method": "Insufficient History",
            "best_model_name": None,
            "message": "Insufficient historical sales data for forecasting",
            "recommendation": (
                f"Currently {sales_count}/{MIN_SALES_FOR_ML} completed sales across "
                f"{distinct_days}/{MIN_DISTINCT_DAYS_FOR_ML} distinct days. "
                "Record more real sales in POS Orders or load the multi-week Kirana Showcase Data to train scikit-learn forecasting models."
            ),
        },
        "summary": summary,
        "model_comparison": [],
        "feature_signals": [],
        "horizons_summary": {},
        "historical_series": historical_series,
        "forecast_series": [],
        "product_forecasts": [],
        "category_breakdown": category_breakdown,
    }


def _compute_category_breakdown(items_df: pd.DataFrame, inv_df: pd.DataFrame) -> List[Dict[str, Any]]:
    if items_df.empty:
        return []

    inv_map = {}
    if not inv_df.empty:
        for _, row in inv_df.iterrows():
            inv_map[row.get("product_id")] = {
                "category": row.get("category_name") or "Uncategorized",
                "color": row.get("category_color") or "#00d4ff",
            }

    df = items_df.copy()
    df["total_price"] = _num_col(df, "total_price", fallback="line_total", default=0.0)
    df["unit_cost"] = _num_col(df, "unit_cost", default=0.0)
    df["quantity"] = _num_col(df, "quantity", default=0.0).astype(int)
    df["profit"] = df["total_price"] - (df["unit_cost"] * df["quantity"])
    df["category"] = df["product_id"].map(lambda pid: inv_map.get(pid, {}).get("category", "Uncategorized"))
    df["color"] = df["product_id"].map(lambda pid: inv_map.get(pid, {}).get("color", "#00d4ff"))

    grouped = (
        df.groupby(["category", "color"], as_index=False)
        .agg(revenue=("total_price", "sum"), profit=("profit", "sum"), units_sold=("quantity", "sum"))
        .sort_values("revenue", ascending=False)
    )
    grouped["revenue"] = grouped["revenue"].round(2)
    grouped["profit"] = grouped["profit"].round(2)
    return grouped.to_dict(orient="records")


def _forecast_per_product(
    sales_df: pd.DataFrame,
    items_df: pd.DataFrame,
    inv_df: pd.DataFrame,
    date_span: pd.DatetimeIndex,
    horizon_days: int,
) -> List[Dict[str, Any]]:
    if items_df.empty or sales_df.empty:
        return []

    sale_date_map = sales_df.set_index("id")["date"].to_dict()
    df = items_df.copy()
    df["date"] = df["sale_id"].map(sale_date_map)
    df = df.dropna(subset=["date"])
    if df.empty:
        return []

    df["quantity"] = _num_col(df, "quantity", default=0.0).astype(int)
    df["total_price"] = _num_col(df, "total_price", fallback="line_total", default=0.0)
    df["unit_cost"] = _num_col(df, "unit_cost", default=0.0)
    df["profit"] = df["total_price"] - (df["unit_cost"] * df["quantity"])

    inv_lookup: Dict[int, Dict[str, Any]] = {}
    if not inv_df.empty:
        for _, row in inv_df.iterrows():
            pid = int(row.get("product_id"))
            inv_lookup[pid] = {
                "product_name": row.get("product_name") or f"Product #{pid}",
                "sku": row.get("sku") or f"SKU-{pid}",
                "category": row.get("category_name") or "General",
                "color": row.get("category_color") or "#00d4ff",
                "current_stock": int(row.get("quantity") or 0),
                "threshold": int(row.get("low_stock_threshold") or 10),
            }

    origin = date_span.min()
    n_hist = len(date_span)

    results = []
    for pid, grp in df.groupby("product_id"):
        pid_int = int(pid)
        meta = inv_lookup.get(
            pid_int,
            {
                "product_name": f"Product #{pid_int}",
                "sku": f"SKU-{pid_int}",
                "category": "General",
                "color": "#00d4ff",
                "current_stock": 0,
                "threshold": 10,
            },
        )

        daily_series = grp.groupby("date")["quantity"].sum().reindex(date_span, fill_value=0.0).astype(float)
        daily_qty = daily_series.values
        total_sold = int(daily_qty.sum())
        total_revenue = round(float(grp["total_price"].sum()), 2)
        total_profit = round(float(grp["profit"].sum()), 2)

        active_days = int(np.count_nonzero(daily_qty))
        sku_model_name = "Weighted Baseline"
        sku_val_mae = 0.0

        if active_days >= 5 and n_hist >= 14:
            X_sku = _build_series_feature_df(daily_series, origin).values
            tscv = TimeSeriesSplit(n_splits=min(3, max(2, n_hist // 14)))
            best_sku_score = float("inf")
            best_sku_model = "Ridge Regression"

            for cand_name in ("Gradient Boosting", "Random Forest", "Ridge Regression"):
                yt_list, yp_list = [], []
                for tr, va in tscv.split(X_sku):
                    if len(tr) < 5:
                        continue
                    c_pipe = _clone_pipeline(cand_name)
                    c_pipe.fit(X_sku[tr], daily_qty[tr])
                    yp = np.maximum(0.0, c_pipe.predict(X_sku[va]))
                    yt_list.extend(daily_qty[va].tolist())
                    yp_list.extend(yp.tolist())
                if yt_list:
                    c_mae = float(mean_absolute_error(yt_list, yp_list))
                    if c_mae < best_sku_score:
                        best_sku_score = c_mae
                        best_sku_model = cand_name

            final_sku_pipe = _clone_pipeline(best_sku_model)
            final_sku_pipe.fit(X_sku, daily_qty)
            preds_30 = _recursive_forecast(final_sku_pipe, daily_series, origin, steps=30)

            sku_model_name = best_sku_model
            sku_val_mae = round(best_sku_score if best_sku_score < float("inf") else 0.0, 2)

            # Stabilize tail estimate softly against recent 14D observed pace
            recent_mean = float(np.mean(daily_qty[-14:]))
            blended_30 = [0.75 * p + 0.25 * recent_mean for p in preds_30]

            pred_7d = int(np.ceil(sum(blended_30[:7])))
            pred_14d = int(np.ceil(sum(blended_30[:14])))
            pred_30d = int(np.ceil(sum(blended_30[:30])))
            predicted_demand = int(np.ceil(sum(blended_30[:horizon_days])))
            avg_daily_demand = round(float(np.mean(blended_30[:horizon_days])), 2)

            half = max(1, n_hist // 2)
            first_pace = float(np.mean(daily_qty[:half]))
            recent_pace = float(np.mean(daily_qty[-half:]))
            slope = recent_pace - first_pace
        elif active_days >= 2 and n_hist >= 2:
            X_hist = np.arange(n_hist, dtype=float).reshape(-1, 1)
            X_fut = np.arange(n_hist, n_hist + 30, dtype=float).reshape(-1, 1)
            lr = Ridge(alpha=1.0)
            lr.fit(X_hist, daily_qty)
            sku_model_name = "Ridge Trend"
            slope = float(lr.coef_[0])
            fut_daily = np.maximum(0.0, lr.predict(X_fut))
            hist_mean = float(np.mean(daily_qty))
            blended = 0.65 * fut_daily + 0.35 * hist_mean
            pred_7d = int(np.ceil(np.sum(blended[:7])))
            pred_14d = int(np.ceil(np.sum(blended[:14])))
            pred_30d = int(np.ceil(np.sum(blended[:30])))
            predicted_demand = int(np.ceil(np.sum(blended[:horizon_days])))
            avg_daily_demand = round(float(np.mean(blended[:horizon_days])), 2)
        else:
            slope = 0.0
            avg_daily_demand = round(float(total_sold) / max(n_hist, 1), 2)
            pred_7d = int(np.ceil(avg_daily_demand * 7))
            pred_14d = int(np.ceil(avg_daily_demand * 14))
            pred_30d = int(np.ceil(avg_daily_demand * 30))
            predicted_demand = int(np.ceil(avg_daily_demand * horizon_days))

        current_stock = meta["current_stock"]
        threshold = meta["threshold"]
        if avg_daily_demand > 0:
            days_until_stockout = round(current_stock / avg_daily_demand, 1)
        else:
            days_until_stockout = None

        stockout_risk_7d = current_stock <= pred_7d
        stockout_risk_14d = current_stock <= pred_14d
        recommended_restock = max(0, predicted_demand + threshold - current_stock)

        if current_stock == 0 or stockout_risk_7d or (days_until_stockout is not None and days_until_stockout <= 4):
            urgency = "critical"
        elif current_stock <= threshold or stockout_risk_14d or (days_until_stockout is not None and days_until_stockout <= horizon_days):
            urgency = "reorder_soon"
        else:
            urgency = "healthy"

        results.append({
            "product_id": pid_int,
            "product_name": meta["product_name"],
            "sku": meta["sku"],
            "category": meta["category"],
            "color": meta["color"],
            "current_stock": current_stock,
            "threshold": threshold,
            "units_sold": total_sold,
            "total_revenue": total_revenue,
            "total_profit": total_profit,
            "avg_daily_demand": avg_daily_demand,
            "predicted_demand": predicted_demand,
            "predicted_demand_7d": pred_7d,
            "predicted_demand_14d": pred_14d,
            "predicted_demand_30d": pred_30d,
            "forecast_horizon_days": horizon_days,
            "demand_trend": "rising" if slope > 0.08 else ("cooling" if slope < -0.08 else "steady"),
            "days_until_stockout": days_until_stockout,
            "stockout_risk_7d": stockout_risk_7d,
            "stockout_risk_14d": stockout_risk_14d,
            "recommended_restock_qty": recommended_restock,
            "urgency": urgency,
            "model_used": sku_model_name,
            "validation_mae": sku_val_mae,
        })

    results.sort(key=lambda r: (r["total_revenue"], r["predicted_demand"]), reverse=True)
    return results
