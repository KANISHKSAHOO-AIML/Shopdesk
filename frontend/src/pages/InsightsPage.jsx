import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BrainCircuit,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Orbit,
  BarChart3,
  PackagePlus,
  Award,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import useAnalyticsStore from '../stores/analyticsStore';
import useTransactionsStore from '../stores/transactionsStore';
import useShowcaseStore from '../stores/showcaseStore';
import PageTransition from '../components/ui/PageTransition';
import GlassCard from '../components/ui/GlassCard';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Analytics3DScene from '../components/three/Analytics3DScene';

export const InsightsPage = () => {
  const navigate = useNavigate();
  const { insights, horizonDays, loading, backendOffline, setHorizonDays, fetchInsights } =
    useAnalyticsStore();
  const salesCount = useTransactionsStore((state) => state.sales.length);
  const { busy: showcaseBusy, loadShowcaseData } = useShowcaseStore();
  const [sceneMode, setSceneMode] = useState('timeline'); // 'timeline' | 'products'

  useEffect(() => {
    const insightOrderCount = insights?.summary?.total_orders;
    if (!insights || (typeof insightOrderCount === 'number' && insightOrderCount !== salesCount)) {
      fetchInsights();
    }
  }, [insights, salesCount, fetchInsights]);

  const handleLoadShowcase = async () => {
    if (showcaseBusy) return;
    try {
      const res = await loadShowcaseData();
      if (res?.success) {
        toast.success('50-day kirana shop data seeded & ML insights trained!');
      } else {
        toast.error(res?.error || 'Failed to seed showcase data');
      }
    } catch (err) {
      toast.error(err?.message || 'Showcase load failed');
    }
  };

  const summary = insights?.summary || {
    total_orders: 0,
    total_units_sold: 0,
    total_revenue: 0,
    total_profit: 0,
    profit_margin_pct: 0,
    avg_order_value: 0,
    predicted_revenue_horizon: 0,
    predicted_profit_horizon: 0,
    predicted_units_horizon: 0,
    trend_direction: 'insufficient_data',
    model_r2: null,
    model_mae: null,
    model_rmse: null,
    best_model_name: null,
    at_risk_7d_count: 0,
    at_risk_14d_count: 0,
  };

  const dataStatus = insights?.data_status || {
    sales_count: 0,
    distinct_days: 0,
    min_required_sales: 3,
    min_required_days: 2,
    training_days: 0,
    engineered_features: 23,
    validation_method: 'Pending',
    message: 'Insufficient historical sales data for forecasting',
  };

  const modelComparison = insights?.model_comparison || [];
  const featureSignals = insights?.feature_signals || [];
  const horizonsSummary = insights?.horizons_summary || {};

  const chartSeries = useMemo(() => {
    const hist = (insights?.historical_series || []).map((h) => ({
      date: h.date,
      observedRevenue: h.revenue,
      observedProfit: h.profit,
      predictedRevenue: null,
      predictedProfit: null,
    }));
    const fore = (insights?.forecast_series || []).map((f) => ({
      date: f.date,
      observedRevenue: null,
      observedProfit: null,
      predictedRevenue: f.predicted_revenue,
      predictedProfit: f.predicted_profit,
      confidenceUpper: f.confidence_upper,
      confidenceLower: f.confidence_lower,
    }));
    return [...hist, ...fore];
  }, [insights]);

  const salesPct = Math.min(
    100,
    Math.round(((dataStatus.sales_count || 0) / (dataStatus.min_required_sales || 3)) * 100)
  );
  const daysPct = Math.min(
    100,
    Math.round(((dataStatus.distinct_days || 0) / (dataStatus.min_required_days || 2)) * 100)
  );

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Header HUD */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 uppercase tracking-widest">
              <BrainCircuit className="w-4 h-4 text-purple-400" />
              Module 6 // Python ML Analytics &amp; TimeSeriesSplit Forecasting
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              3D Sales Intelligence &amp; Restock Advisor
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex items-center gap-1">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setHorizonDays(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                    horizonDays === d
                      ? 'bg-purple-500/25 text-purple-200 border border-purple-400/50'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}D Horizon
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchInsights()}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-cyan-300 flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Re-Train ML</span>
            </button>
          </div>
        </div>

        {/* Observed KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard gradient="cyan" hoverEffect={false}>
            <p className="text-[11px] font-mono uppercase text-cyan-300">Observed Sales Revenue</p>
            <div className="text-2xl font-black font-mono text-white mt-1">
              <AnimatedCounter value={summary.total_revenue} prefix="$" decimals={2} />
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-1">
              {summary.total_orders} orders • {summary.total_units_sold} units sold
            </p>
          </GlassCard>

          <GlassCard gradient="emerald" hoverEffect={false}>
            <p className="text-[11px] font-mono uppercase text-emerald-300">Observed Gross Profit</p>
            <div className="text-2xl font-black font-mono text-emerald-400 mt-1">
              <AnimatedCounter value={summary.total_profit} prefix="$" decimals={2} />
            </div>
            <p className="text-[11px] font-mono text-emerald-300 mt-1">
              Profit Margin: {summary.profit_margin_pct}%
            </p>
          </GlassCard>

          <GlassCard gradient="purple" hoverEffect={false}>
            <p className="text-[11px] font-mono uppercase text-purple-300">
              ML Predicted Revenue ({horizonDays}D)
            </p>
            <div className="text-2xl font-black font-mono text-purple-300 mt-1">
              {insights?.sufficient_data ? (
                <AnimatedCounter value={summary.predicted_revenue_horizon} prefix="$" decimals={2} />
              ) : (
                <span className="text-base text-slate-400">Awaiting Data</span>
              )}
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-1">
              {insights?.sufficient_data
                ? `Est. Profit: $${Number(summary.predicted_profit_horizon || 0).toFixed(2)} • ${summary.predicted_units_horizon || 0}u`
                : 'No fabricated predictions'}
            </p>
          </GlassCard>

          <GlassCard gradient="magenta" hoverEffect={false}>
            <p className="text-[11px] font-mono uppercase text-pink-300">Best Model &amp; Validation</p>
            <div className="text-lg font-black font-mono text-white mt-1.5 flex items-center gap-2 uppercase truncate">
              {summary.trend_direction === 'growing' && <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />}
              {summary.trend_direction === 'declining' && <TrendingDown className="w-5 h-5 text-rose-400 shrink-0" />}
              {(summary.trend_direction === 'stable' || summary.trend_direction === 'insufficient_data') && (
                <Minus className="w-5 h-5 text-cyan-400 shrink-0" />
              )}
              <span className="truncate">
                {summary.best_model_name || String(summary.trend_direction || 'idle').replace('_', ' ')}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-1">
              {summary.model_mae !== null && summary.model_mae !== undefined
                ? `MAE=$${summary.model_mae} • RMSE=$${summary.model_rmse ?? summary.model_mae} • R²=${summary.model_r2}`
                : `Min ${dataStatus.min_required_sales} sales / ${dataStatus.min_required_days} days`}
            </p>
          </GlassCard>
        </div>

        {/* Loading or Content */}
        {loading && !insights ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner text="Engineering pandas lag/rolling features & training scikit-learn models..." />
          </div>
        ) : !insights?.sufficient_data ? (
          /* STRICT INSUFFICIENT HISTORICAL DATA EMPTY STATE */
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-8 sm:p-14 rounded-3xl glass-panel border border-purple-400/30 text-center space-y-6 bg-navy-950/80"
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-purple-500/20 via-cyan-500/20 to-pink-500/20 border border-purple-400/40 flex items-center justify-center mx-auto shadow-lg">
              <BrainCircuit className="w-10 h-10 text-purple-300 animate-pulse" />
            </div>

            <div className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-purple-500/15 text-purple-300 border border-purple-400/30">
              DATA SUFFICIENCY CHECK // ZERO FAKE FORECASTS
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold font-mono text-white">
              {dataStatus.message || 'Insufficient historical sales data for forecasting'}
            </h2>

            <p className="text-xs sm:text-sm font-mono text-slate-300 max-w-xl mx-auto leading-relaxed">
              {dataStatus.recommendation}
            </p>

            {/* Real Progress Bars toward ML Activation */}
            <div className="max-w-lg mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-left font-mono text-xs">
              <div className="p-4 rounded-xl bg-navy-900/70 border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Completed Sales</span>
                  <span className="text-cyan-300 font-bold">
                    {dataStatus.sales_count} / {dataStatus.min_required_sales}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-navy-950 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${salesPct}%` }}
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-navy-900/70 border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Distinct Active Days</span>
                  <span className="text-purple-300 font-bold">
                    {dataStatus.distinct_days} / {dataStatus.min_required_days}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-navy-950 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-400 to-pink-500 transition-all duration-500"
                    style={{ width: `${daysPct}%` }}
                  />
                </div>
              </div>
            </div>

            {backendOffline && (
              <div className="max-w-lg mx-auto p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs font-mono text-amber-200">
                Python backend (port 5000) is currently unreachable. Start <code className="text-white">python backend/app.py</code> to enable live scikit-learn predictions.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/transactions')}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500 text-black font-mono font-bold text-xs inline-flex items-center gap-2 hover:opacity-95 shadow-lg shadow-cyan-500/25"
              >
                <ShoppingBag className="w-4 h-4 text-black" />
                RECORD REAL SALES IN POS TERMINAL
              </button>

              <button
                type="button"
                onClick={handleLoadShowcase}
                disabled={showcaseBusy}
                className="px-5 py-3 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 font-mono font-bold text-xs inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Sparkles className={`w-4 h-4 text-cyan-300 ${showcaseBusy ? 'animate-pulse' : ''}`} />
                {showcaseBusy ? 'SEEDING 50D SHOP DATA...' : 'LOAD 50-DAY KIRANA DEMO'}
              </button>
            </div>
          </motion.div>
        ) : (
          /* LIVE 3D ANALYTICS & ML FORECAST DASHBOARD */
          <>
            {/* Multi-Horizon 7D / 14D / 30D Summary Strip */}
            {Object.keys(horizonsSummary).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[7, 14, 30].map((h) => {
                  const item = horizonsSummary[`${h}d`] || {};
                  const active = horizonDays === h;
                  const atRiskCount = h === 7 ? summary.at_risk_7d_count : h === 14 ? summary.at_risk_14d_count : summary.at_risk_skus;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizonDays(h)}
                      className={`text-left p-4 rounded-2xl glass-panel border transition-all ${
                        active
                          ? 'border-purple-400/70 bg-purple-950/30 shadow-lg shadow-purple-500/15'
                          : 'border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className={`font-bold uppercase ${active ? 'text-purple-300' : 'text-cyan-300'}`}>
                          {h}-Day Trajectory
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/5 text-slate-300 text-[10px]">
                          {item.predicted_units || 0} est. units
                        </span>
                      </div>
                      <div className="text-xl font-black font-mono text-white mt-1.5">
                        ${Number(item.predicted_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1">
                        <span className="text-emerald-400">
                          Est. Profit: ${Number(item.predicted_profit || 0).toFixed(2)}
                        </span>
                        <span className={atRiskCount > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                          {atRiskCount} SKUs at risk
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3D Interactive Scene Switcher */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{dataStatus.model_type || 'scikit-learn Regression Model Active'}</span>
                </div>

                <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSceneMode('timeline')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      sceneMode === 'timeline'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>3D Forecast Pillars</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSceneMode('products')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      sceneMode === 'products'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    <span>3D Product Velocity Ring</span>
                  </button>
                </div>
              </div>

              <Analytics3DScene
                historicalSeries={insights.historical_series || []}
                forecastSeries={insights.forecast_series || []}
                productForecasts={insights.product_forecasts || []}
                mode={sceneMode}
              />
            </div>

            {/* Historical vs Predicted Chart + Category Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 glass-panel p-5 rounded-2xl border border-cyan-500/20">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h3 className="text-sm font-mono font-bold uppercase text-white">
                    Observed Shop Sales vs {horizonDays}-Day ML Forecast Trend
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">
                    {dataStatus.training_days || insights.historical_series?.length || 0}d history •{' '}
                    {dataStatus.engineered_features || 23} engineered features
                  </span>
                </div>
                <div className="w-full h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e295d" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0a0e27',
                          borderColor: '#b537f2',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend />
                      <Bar dataKey="observedRevenue" name="Observed Revenue ($)" fill="#00d4ff" radius={[4, 4, 0, 0]} />
                      <Area
                        type="monotone"
                        dataKey="confidenceUpper"
                        name="Upper Bound ($)"
                        fill="#b537f2"
                        stroke="none"
                        fillOpacity={0.14}
                      />
                      <Line
                        type="monotone"
                        dataKey="predictedRevenue"
                        name="Predicted Revenue ($)"
                        stroke="#b537f2"
                        strokeWidth={3}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="predictedProfit"
                        name="Predicted Profit ($)"
                        stroke="#00ff88"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-panel p-5 rounded-2xl border border-purple-500/20 space-y-4">
                <h3 className="text-sm font-mono font-bold uppercase text-white">
                  Category Revenue Split
                </h3>
                <div className="space-y-3">
                  {(insights.category_breakdown || []).map((cat) => (
                    <div
                      key={cat.category}
                      className="p-3 rounded-xl bg-navy-950/60 border border-white/10 text-xs font-mono"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: cat.color || '#00d4ff' }}
                          />
                          {cat.category}
                        </span>
                        <span className="text-cyan-300 font-bold">
                          ${Number(cat.revenue || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                        <span>{cat.units_sold} units sold</span>
                        <span className="text-emerald-400">
                          Profit: ${Number(cat.profit || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Model Comparison (TimeSeriesSplit CV) & Engineered Feature Signals */}
            {(modelComparison.length > 0 || featureSignals.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel p-5 rounded-2xl border border-cyan-500/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2">
                      <Award className="w-4 h-4 text-cyan-400" />
                      scikit-learn Model Benchmarking
                    </h3>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                      {dataStatus.validation_method || 'TimeSeriesSplit CV'}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-navy-950/80 text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-2.5 px-3">Pipeline Regressor</th>
                          <th className="py-2.5 px-3 text-right">CV MAE</th>
                          <th className="py-2.5 px-3 text-right">CV RMSE</th>
                          <th className="py-2.5 px-3 text-right">R²</th>
                          <th className="py-2.5 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-slate-200">
                        {modelComparison.map((mc) => (
                          <tr key={mc.model} className={mc.selected ? 'bg-purple-500/10' : ''}>
                            <td className="py-2.5 px-3 font-bold text-white">{mc.model}</td>
                            <td className="py-2.5 px-3 text-right text-cyan-300">${mc.mae}</td>
                            <td className="py-2.5 px-3 text-right text-purple-300">${mc.rmse}</td>
                            <td className="py-2.5 px-3 text-right">{mc.r2}</td>
                            <td className="py-2.5 px-3 text-right">
                              {mc.selected ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                  SELECTED
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500">Evaluated</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="glass-panel p-5 rounded-2xl border border-purple-500/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-purple-400" />
                      Top Engineered pandas Signals
                    </h3>
                    <span className="text-[10px] font-mono text-slate-400">
                      1D/2D/7D/14D Lags + Rolling + Weekday
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {featureSignals.slice(0, 6).map((sig) => (
                      <div key={sig.feature} className="space-y-1 text-xs font-mono">
                        <div className="flex justify-between text-slate-300">
                          <span>{sig.label}</span>
                          <span className="text-cyan-300 font-bold">{sig.importance_pct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-navy-950 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-400 to-purple-500"
                            style={{ width: `${Math.min(100, Math.max(4, sig.importance_pct * 2.2))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Per-Product Demand Forecast & Restock Recommendations */}
            <div className="overflow-hidden rounded-2xl glass-panel border border-cyan-500/20">
              <div className="p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-mono font-bold uppercase text-white">
                    Per-Product Demand Forecast &amp; Restocking Decisions ({horizonDays}D Selected)
                  </h3>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    Evaluates 7D, 14D, and 30D predicted demand against live stock thresholds
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/transactions')}
                  className="px-3.5 py-2 rounded-xl cyber-button-primary text-xs font-mono font-bold inline-flex items-center gap-1.5 self-start"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Open Purchase Order Entry</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-navy-950/80 text-cyan-400 border-b border-white/10">
                    <tr>
                      <th className="py-3.5 px-4">Product / SKU</th>
                      <th className="py-3.5 px-4 text-center">In Stock</th>
                      <th className="py-3.5 px-4 text-center">Avg Daily</th>
                      <th className={`py-3.5 px-3 text-center ${horizonDays === 7 ? 'text-purple-300' : ''}`}>7D Est.</th>
                      <th className={`py-3.5 px-3 text-center ${horizonDays === 14 ? 'text-purple-300' : ''}`}>14D Est.</th>
                      <th className={`py-3.5 px-3 text-center ${horizonDays === 30 ? 'text-purple-300' : ''}`}>30D Est.</th>
                      <th className="py-3.5 px-4 text-center">Days Left</th>
                      <th className="py-3.5 px-4 text-center">Rec. Restock</th>
                      <th className="py-3.5 px-4">Restock Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-200">
                    {(insights.product_forecasts || []).map((pf) => (
                      <tr key={pf.product_id} className="hover:bg-white/5">
                        <td className="py-3.5 px-4">
                          <div className="font-sans font-bold text-white">{pf.product_name}</div>
                          <div className="text-[10px] text-cyan-400">
                            {pf.sku} • {pf.model_used || 'ML Model'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold">{pf.current_stock}</td>
                        <td className="py-3.5 px-4 text-center">{pf.avg_daily_demand}/d</td>
                        <td className={`py-3.5 px-3 text-center ${horizonDays === 7 ? 'font-bold text-purple-300' : 'text-slate-300'}`}>
                          {pf.predicted_demand_7d ?? pf.predicted_demand}u
                        </td>
                        <td className={`py-3.5 px-3 text-center ${horizonDays === 14 ? 'font-bold text-purple-300' : 'text-slate-300'}`}>
                          {pf.predicted_demand_14d ?? '-'}u
                        </td>
                        <td className={`py-3.5 px-3 text-center ${horizonDays === 30 ? 'font-bold text-purple-300' : 'text-slate-300'}`}>
                          {pf.predicted_demand_30d ?? '-'}u
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {pf.days_until_stockout !== null ? `${pf.days_until_stockout}d` : 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-cyan-300">
                          {pf.recommended_restock_qty > 0 ? `+${pf.recommended_restock_qty} units` : '0'}
                        </td>
                        <td className="py-3.5 px-4">
                          {pf.urgency === 'critical' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> CRITICAL
                            </span>
                          ) : pf.urgency === 'reorder_soon' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> REORDER SOON
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> HEALTHY
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </PageTransition>
  );
};

export default InsightsPage;
