import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Boxes,
  Layers,
  AlertTriangle,
  TrendingUp,
  Cpu,
  ArrowUpRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  PlusCircle,
  Inbox
} from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import useCatalogueStore from '../stores/catalogueStore';
import useInventoryStore from '../stores/inventoryStore';
import useShowcaseStore from '../stores/showcaseStore';
import PageTransition from '../components/ui/PageTransition';
import GlassCard from '../components/ui/GlassCard';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import InventoryBars3D from '../components/three/InventoryBars3D';
import StockAlertOrbs from '../components/three/StockAlertOrbs';

export const DashboardPage = () => {
  const navigate = useNavigate();
  const { profile, isAdmin } = useAuthStore();
  const { products, hydrated: productsHydrated, fetchProducts } = useCatalogueStore();
  const { inventory, alerts, stats, hydrated: invHydrated, fetchInventory } = useInventoryStore();
  const { busy: showcaseBusy, loadShowcaseData } = useShowcaseStore();

  const handleLoadShowcase = async () => {
    if (showcaseBusy) return;
    try {
      const res = await loadShowcaseData();
      if (res?.success) {
        toast.success(
          res.source === 'supabase'
            ? 'Everyday shop showcase loaded into Supabase!'
            : 'Everyday shop showcase loaded!'
        );
      } else {
        toast.error(res?.error || 'Failed to load showcase demo data');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load showcase demo data');
    }
  };

  useEffect(() => {
    if (!productsHydrated && products.length === 0) fetchProducts();
    if (!invHydrated && inventory.length === 0) fetchInventory();
  }, [productsHydrated, invHydrated, products.length, inventory.length, fetchProducts, fetchInventory]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
  };

  const hasData = products.length > 0 || inventory.length > 0;

  return (
    <PageTransition>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto pb-12"
      >
        {/* Welcome Command Banner */}
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden p-6 sm:p-8 rounded-3xl glass-panel border border-cyan-500/30 bg-gradient-to-r from-navy-900/90 via-navy-800/60 to-purple-950/60 shadow-2xl"
        >
          <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                Store Operations Command Center
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Welcome Back,{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-indigo-300 to-pink-500">
                  {profile?.full_name || (isAdmin ? 'Store Admin' : 'Store Staff')}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl font-mono">
                {hasData
                  ? 'Live inventory & POS telemetry synchronized across all tabs.'
                  : 'Zero pre-initialized data mode active. Add products manually or click Load Showcase Data.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3.5 py-2 rounded-xl bg-navy-950/80 border border-white/10 text-xs font-mono text-slate-300 flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                <span>ROLE: {isAdmin ? 'ADMIN (OWNER)' : 'STAFF'}</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 4 Primary Metric HUD Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 1: Total Products */}
          <motion.div variants={itemVariants}>
            <GlassCard gradient="cyan" hoverEffect glow>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                    Total Products
                  </p>
                  <h3 className="text-3xl font-black text-white mt-1.5 font-mono">
                    <AnimatedCounter value={products.length} duration={1.0} />
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-cyan-400 mt-2 font-mono">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{products.length} User Records</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-cyan-400 shadow-glow-cyan">
                  <Boxes className="w-6 h-6" />
                </div>
              </div>
            </GlassCard>
          </motion.div>

          {/* Card 2: Total Units in Stock */}
          <motion.div variants={itemVariants}>
            <GlassCard gradient="emerald" hoverEffect glow>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                    Units in Stock
                  </p>
                  <h3 className="text-3xl font-black text-white mt-1.5 font-mono">
                    <AnimatedCounter value={stats.totalUnits} duration={1.0} />
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 mt-2 font-mono">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Live Stock Count</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-400 shadow-glow-emerald">
                  <Cpu className="w-6 h-6" />
                </div>
              </div>
            </GlassCard>
          </motion.div>

          {/* Card 3: Valuation */}
          <motion.div variants={itemVariants}>
            <GlassCard gradient="purple" hoverEffect glow>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-purple-300">
                    Total Valuation
                  </p>
                  <h3 className="text-3xl font-black text-white mt-1.5 font-mono">
                    <AnimatedCounter
                      value={stats.totalValue}
                      prefix="$"
                      decimals={2}
                      duration={1.2}
                    />
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-purple-300 mt-2 font-mono">
                    <span>Aggregated Value</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/30 text-purple-300">
                  <ArrowUpRight className="w-6 h-6" />
                </div>
              </div>
            </GlassCard>
          </motion.div>

          {/* Card 4: Critical Stock Warnings */}
          <motion.div variants={itemVariants}>
            <GlassCard gradient="magenta" hoverEffect glow>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-rose-300">
                    Stock Alerts
                  </p>
                  <h3 className="text-3xl font-black text-rose-400 mt-1.5 font-mono">
                    <AnimatedCounter value={alerts.length} duration={1.0} />
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-400 mt-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>{stats.outOfStockCount} Depleted Units</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-rose-400 shadow-glow-danger">
                  <AlertTriangle className="w-6 h-6" />
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>

        {/* Task 2: Empty State vs Live 3D Data Visualizations */}
        {!hasData ? (
          /* Animated Futuristic Empty State Screen */
          <motion.div
            variants={itemVariants}
            className="p-8 sm:p-14 rounded-3xl glass-panel-glow border border-cyan-400/30 text-center relative overflow-hidden bg-navy-950/80 my-4"
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-cyan-500/20 via-indigo-500/20 to-pink-500/20 border border-cyan-400/40 flex items-center justify-center mx-auto mb-5 shadow-glow-cyan">
              <Inbox className="w-10 h-10 text-cyan-300 animate-pulse" />
            </div>

            <div className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 mb-3">
              ZERO PRE-INITIALIZED DATA // CLEAN SLATE
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold font-mono text-white mb-2">
              No Products in Store Database
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 font-mono max-w-xl mx-auto mb-6 leading-relaxed">
              Every table starts empty with zero preloaded mock data. Add your everyday shop items through the Catalogue or click Load Showcase Data for an instant demonstration.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {isAdmin ? (
                <button
                  onClick={() => navigate('/catalogue')}
                  className="px-6 py-3 rounded-xl font-mono font-bold text-xs bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 text-black hover:opacity-95 shadow-lg shadow-cyan-500/30 flex items-center gap-2 transition-all hover:scale-105 active:scale-95"
                >
                  <PlusCircle className="w-4 h-4 text-black" />
                  ADD YOUR FIRST PRODUCT
                </button>
              ) : (
                <div className="px-5 py-2.5 rounded-xl bg-navy-900 border border-slate-700 text-xs font-mono text-slate-400">
                  Awaiting Store Admin Setup — Products added by Admins will appear here in real-time.
                </div>
              )}

              <button
                type="button"
                onClick={handleLoadShowcase}
                disabled={showcaseBusy}
                className="px-5 py-3 rounded-xl font-mono font-bold text-xs bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 disabled:opacity-60"
              >
                <Sparkles className={`w-4 h-4 text-cyan-300 ${showcaseBusy ? 'animate-pulse' : ''}`} />
                {showcaseBusy ? 'LOADING SHOWCASE...' : 'LOAD SHOWCASE DATA'}
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            {/* 3D Visualizations Grid */}
            <motion.div variants={itemVariants} className="w-full">
              <InventoryBars3D inventory={inventory} />
            </motion.div>

            {/* 3D Stock Alert Orbs & Live Inventory Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <motion.div variants={itemVariants}>
                <StockAlertOrbs alerts={alerts} onSelectAlert={() => navigate('/inventory')} />
              </motion.div>

              <motion.div variants={itemVariants}>
                <div className="h-[360px] glass-panel rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin-slow" />
                      <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                        Live Store Stock Feed
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30">
                      LIVE SYNC
                    </span>
                  </div>

                  <div className="space-y-3 my-3 overflow-y-auto pr-1">
                    {inventory.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-3 rounded-xl bg-navy-950/60 border border-white/5 hover:border-cyan-500/30 transition-all flex items-start gap-3 text-xs"
                      >
                        <div
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            inv.quantity === 0
                              ? 'bg-rose-500 animate-pulse'
                              : inv.quantity <= inv.threshold
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                        />
                        <div className="flex-1">
                          <div className="font-semibold text-white tracking-wide">
                            {inv.name} ({inv.sku})
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Stock: {inv.quantity} units • Location: {inv.warehouse}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>Buffer: Synchronized</span>
                    <span className="text-cyan-400">{inventory.length} Modules Online</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </motion.div>
    </PageTransition>
  );
};

export default DashboardPage;
