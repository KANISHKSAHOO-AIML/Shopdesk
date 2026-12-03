import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import useTransactionsStore from './transactionsStore';
import useInventoryStore from './inventoryStore';

// ZERO PRE-INITIALIZED DATA: Insights start empty and reflect real ML backend output only.
export const useAnalyticsStore = create(
  persist(
    (set, get) => ({
      insights: null,
      horizonDays: 7,
      loading: false,
      backendOffline: false,
      error: null,

      setHorizonDays: (days) => {
        set({ horizonDays: days });
        get().fetchInsights(days);
      },

      fetchInsights: async (horizonOverride = null) => {
        const horizon = horizonOverride || get().horizonDays;
        set({ loading: true, error: null, backendOffline: false });

        const txState = useTransactionsStore.getState();
        const invState = useInventoryStore.getState();
        const hasLocalRecords = txState.sales.some(
          (s) => (s.is_demo && Number(s.id) >= 9000) || s.is_local_only
        );

        if (hasLocalRecords) {
          try {
            const flatSaleItems = txState.sales.flatMap((s) => s.sale_items || []);
            const flatInventory = invState.inventory.map((i) => ({
              product_id: i.productId,
              product_name: i.name,
              sku: i.sku,
              category_name: i.category,
              category_color: i.categoryColor,
              quantity: i.quantity,
              low_stock_threshold: i.threshold,
            }));
            const customRes = await api.runCustomForecast({
              sales: txState.sales,
              sale_items: flatSaleItems,
              inventory: flatInventory,
              horizon,
            });
            set({ insights: customRes, loading: false, backendOffline: false });
            return customRes;
          } catch (err) {
            const uniqueDays = new Set(
              txState.sales.map((s) => (s.sale_date ? new Date(s.sale_date).toISOString().slice(0, 10) : null)).filter(Boolean)
            ).size;
            const totalRev = txState.sales.reduce((acc, s) => acc + (parseFloat(s.total_amount) || 0), 0);
            const totalCost = txState.sales.reduce((acc, s) => acc + (parseFloat(s.total_cost) || 0), 0);
            const totalUnits = txState.sales
              .flatMap((s) => s.sale_items || [])
              .reduce((acc, it) => acc + (parseInt(it.quantity, 10) || 0), 0);

            set({
              insights: {
                sufficient_data: false,
                backend_offline: Boolean(err.isNetworkError),
                data_status: {
                  sales_count: txState.sales.length,
                  distinct_days: uniqueDays,
                  min_required_sales: 3,
                  min_required_days: 2,
                  message: err.isNetworkError
                    ? 'Python ML API unreachable — start Flask backend to run scikit-learn forecasting.'
                    : err.message,
                },
                summary: {
                  total_orders: txState.sales.length,
                  total_units_sold: totalUnits,
                  total_revenue: Number(totalRev.toFixed(2)),
                  total_profit: Number((totalRev - totalCost).toFixed(2)),
                  profit_margin_pct: totalRev > 0 ? Number((((totalRev - totalCost) / totalRev) * 100).toFixed(2)) : 0,
                  predicted_revenue_horizon: 0,
                  predicted_profit_horizon: 0,
                  trend_direction: 'insufficient_data',
                },
                historical_series: [],
                forecast_series: [],
                product_forecasts: [],
                category_breakdown: [],
              },
              loading: false,
              backendOffline: Boolean(err.isNetworkError),
            });
            return null;
          }
        }

        try {
          const data = await api.getMlInsights(horizon);
          set({ insights: data, loading: false, backendOffline: false });
          return data;
        } catch (err) {
          if (isSupabaseConfigured) {
            try {
              const fetchAllTable = async (table, cols, orderCol = 'id') => {
                const pageSize = 1000;
                const allRows = [];
                let from = 0;
                while (true) {
                  let q = supabase.from(table).select(cols).range(from, from + pageSize - 1);
                  if (orderCol) q = q.order(orderCol, { ascending: true });
                  const { data: batch, error } = await q;
                  if (error) throw error;
                  if (!batch || batch.length === 0) break;
                  allRows.push(...batch);
                  if (batch.length < pageSize) break;
                  from += pageSize;
                }
                return allRows;
              };

              const [salesRows, itemsRows, invRes] = await Promise.all([
                fetchAllTable('sales', 'id, invoice_number, sale_date, total_amount, total_cost, customer_id', 'sale_date'),
                fetchAllTable('sale_items', 'id, sale_id, product_id, quantity, unit_price, unit_cost, total_price', 'id'),
                supabase.from('inventory_with_products').select('*'),
              ]);

              const invRows = invRes.data || [];

              if (!err.isNetworkError && salesRows.length >= 3) {
                try {
                  const customRes = await api.runCustomForecast({
                    sales: salesRows,
                    sale_items: itemsRows,
                    inventory: invRows,
                    horizon,
                  });
                  set({ insights: customRes, loading: false, backendOffline: false });
                  return customRes;
                } catch {
                  // continue
                }
              }

              const uniqueDays = new Set(
                salesRows.map((s) => (s.sale_date ? new Date(s.sale_date).toISOString().slice(0, 10) : null)).filter(Boolean)
              ).size;
              const totalRev = salesRows.reduce((acc, s) => acc + (parseFloat(s.total_amount) || 0), 0);
              const totalCost = salesRows.reduce((acc, s) => acc + (parseFloat(s.total_cost) || 0), 0);
              const totalUnits = itemsRows.reduce((acc, it) => acc + (parseInt(it.quantity, 10) || 0), 0);

              const fallbackPayload = {
                success: true,
                sufficient_data: false,
                backend_offline: Boolean(err.isNetworkError),
                data_status: {
                  sales_count: salesRows.length,
                  distinct_days: uniqueDays,
                  min_required_sales: 3,
                  min_required_days: 2,
                  message: err.isNetworkError
                    ? salesRows.length < 3 || uniqueDays < 2
                      ? 'Insufficient historical sales data for forecasting'
                      : 'Python ML service offline — start Flask backend (`python app.py`) to run scikit-learn regression.'
                    : 'Insufficient historical sales data for forecasting',
                  recommendation: err.isNetworkError
                    ? 'Ensure the Flask API (port 5000) is running and record at least 3 sales across 2+ distinct days (or Load Showcase Data to demo).'
                    : 'Record at least 3 sales across 2+ distinct days (or click Load Showcase Data) to activate forecasting.',
                },
                summary: {
                  total_orders: salesRows.length,
                  total_units_sold: totalUnits,
                  total_revenue: Number(totalRev.toFixed(2)),
                  total_cogs: Number(totalCost.toFixed(2)),
                  total_profit: Number((totalRev - totalCost).toFixed(2)),
                  profit_margin_pct: totalRev > 0 ? Number((((totalRev - totalCost) / totalRev) * 100).toFixed(2)) : 0,
                  avg_order_value: salesRows.length > 0 ? Number((totalRev / salesRows.length).toFixed(2)) : 0,
                  total_skus: invRows.length,
                  at_risk_skus: invRows.filter((i) => (i.quantity || 0) <= (i.low_stock_threshold || 10)).length,
                  predicted_revenue_horizon: 0,
                  predicted_profit_horizon: 0,
                  forecast_horizon_days: horizon,
                  trend_direction: 'insufficient_data',
                  model_r2: null,
                  model_mae: null,
                },
                historical_series: [],
                forecast_series: [],
                product_forecasts: [],
                category_breakdown: [],
              };

              set({
                insights: fallbackPayload,
                loading: false,
                backendOffline: Boolean(err.isNetworkError),
                error: err.isNetworkError ? err.message : null,
              });
              return fallbackPayload;
            } catch (supaErr) {
              set({ loading: false, error: supaErr.message, backendOffline: Boolean(err.isNetworkError) });
              return null;
            }
          }

          set({
            insights: {
              sufficient_data: false,
              data_status: {
                sales_count: 0,
                distinct_days: 0,
                min_required_sales: 3,
                min_required_days: 2,
                message: 'Insufficient historical sales data for forecasting',
                recommendation: 'Record real sales in Transactions across 2+ days or click Load Showcase Data to run a live ML demo.',
              },
              summary: {
                total_orders: 0,
                total_units_sold: 0,
                total_revenue: 0,
                total_cogs: 0,
                total_profit: 0,
                profit_margin_pct: 0,
                avg_order_value: 0,
                total_skus: 0,
                at_risk_skus: 0,
                predicted_revenue_horizon: 0,
                predicted_profit_horizon: 0,
                forecast_horizon_days: horizon,
                trend_direction: 'insufficient_data',
              },
              historical_series: [],
              forecast_series: [],
              product_forecasts: [],
              category_breakdown: [],
            },
            loading: false,
            backendOffline: Boolean(err.isNetworkError),
          });
          return null;
        }
      },
    }),
    {
      name: 'shop-analytics-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        insights: state.insights,
        horizonDays: state.horizonDays,
      }),
    }
  )
);

export default useAnalyticsStore;
