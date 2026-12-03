import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  LogOut,
  Search,
  Radio,
  ExternalLink,
  ChevronDown,
  AlertTriangle,
  XCircle,
  Sparkles,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../stores/authStore';
import useInventoryStore from '../../stores/inventoryStore';
import useCatalogueStore from '../../stores/catalogueStore';
import useShowcaseStore from '../../stores/showcaseStore';
import SearchBar from '../ui/SearchBar';

export const TopBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, logout } = useAuthStore();
  const { alerts } = useInventoryStore();
  const { searchProducts } = useCatalogueStore();
  const {
    showcaseActive,
    showcaseSource,
    busy: showcaseBusy,
    checkShowcaseStatus,
    loadShowcaseData,
    clearShowcaseData,
  } = useShowcaseStore();

  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    checkShowcaseStatus();
  }, [checkShowcaseStatus]);

  const handleReseedShowcase = async () => {
    if (showcaseBusy) return;
    try {
      const res = await loadShowcaseData();
      if (res?.success) {
        toast.success(
          res.source === 'supabase'
            ? '50-day kirana showcase data refreshed in Supabase!'
            : '50-day kirana showcase refreshed locally!'
        );
      } else {
        toast.error(res?.error || 'Failed to re-seed showcase data');
      }
    } catch (err) {
      toast.error(err?.message || 'Re-seed failed');
    }
  };

  const handleToggleShowcase = async () => {
    if (showcaseBusy) return;
    try {
      if (showcaseActive) {
        const res = await clearShowcaseData();
        if (res?.success) {
          toast.success('Showcase demo data cleared cleanly');
        } else {
          toast.error(res?.error || 'Failed to clear showcase demo data');
        }
      } else {
        const res = await loadShowcaseData();
        if (res?.success) {
          toast.success(
            res.source === 'supabase'
              ? 'Showcase shop dataset loaded into Supabase!'
              : 'Opt-in Showcase demo loaded (local presentation mode)'
          );
        } else {
          toast.error(res?.error || 'Failed to load showcase demo data');
        }
      }
    } catch (err) {
      toast.error(err?.message || 'Showcase operation failed');
    }
  };

  const handleSearch = (term) => {
    setSearchValue(term);
    searchProducts(term);
    if (term.trim() && location.pathname !== '/catalogue') {
      navigate('/catalogue');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const hasCritical = alerts.some((a) => a.severity === 'critical');

  return (
    <header className="h-20 w-full glass-panel border-b border-cyan-500/20 backdrop-blur-xl px-6 flex items-center justify-between z-20">
      {/* Left: Telemetry / Path Breadcrumb */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-navy-950/80 border border-cyan-500/30 text-xs font-mono text-cyan-300">
          <Radio className="w-3.5 h-3.5 text-cyan-accent animate-pulse" />
          <span className="text-white/60">NODE:</span>
          <span className="font-bold uppercase tracking-wider text-cyan-accent">
            {location.pathname.replace('/', '') || 'DASHBOARD'}
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>LIVE STORE SYNC ACTIVE</span>
        </div>
      </div>

      {/* Center: Quick Global Search */}
      <div className="hidden md:block">
        <SearchBar
          value={searchValue}
          onChange={handleSearch}
          placeholder="Search product, category, or SKU..."
        />
      </div>

      {/* Right: Showcase Demo Controls, Notifications, User, Logout */}
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        {/* Opt-in Presentation Showcase Seed / Re-seed / Clear Controls */}
        {showcaseActive && (
          <button
            type="button"
            onClick={handleReseedShowcase}
            disabled={showcaseBusy}
            title="Re-seed fresh 50-day everyday shop dataset & retrain ML insights"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-mono text-xs border bg-cyan-500/10 border-cyan-500/35 text-cyan-300 hover:bg-cyan-500/20 hover:border-cyan-400 transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${showcaseBusy ? 'animate-spin' : ''}`} />
            <span className="hidden lg:inline">Re-seed</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleShowcase}
          disabled={showcaseBusy}
          title={
            showcaseActive
              ? 'Remove demo-tagged records without touching genuine user entries'
              : 'Load realistic 50-day local shop data for live presentation'
          }
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs border transition-all disabled:opacity-60 ${
            showcaseActive
              ? 'bg-amber-500/15 border-amber-400/50 text-amber-300 hover:bg-amber-500/25 shadow-sm'
              : 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300 hover:bg-cyan-500/20 hover:border-cyan-400'
          }`}
        >
          {showcaseActive ? (
            <>
              <RotateCcw className={`w-3.5 h-3.5 ${showcaseBusy ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {showcaseBusy ? 'Clearing...' : 'Clear Demo Data'}
              </span>
              {showcaseSource === 'local' && (
                <span className="hidden xl:inline text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                  LOCAL
                </span>
              )}
            </>
          ) : (
            <>
              <Sparkles className={`w-3.5 h-3.5 ${showcaseBusy ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline">
                {showcaseBusy ? 'Loading...' : 'Load Showcase Data'}
              </span>
            </>
          )}
        </button>

        {/* Alerts Notification Bell with Pulse */}
        <div className="relative">
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsAlertOpen(!isAlertOpen)}
            className="relative p-2.5 rounded-xl bg-navy-900/60 border border-white/10 hover:border-cyan-400/40 text-slate-300 hover:text-white transition-colors"
          >
            <Bell className="w-5 h-5" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    hasCritical ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-4 w-4 text-[9px] font-mono font-bold items-center justify-center text-white ${
                    hasCritical ? 'bg-rose-600' : 'bg-amber-500'
                  }`}
                >
                  {alerts.length}
                </span>
              </span>
            )}
          </motion.button>

          {/* Alerts Dropdown Drawer */}
          <AnimatePresence>
            {isAlertOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl glass-panel bg-navy-950/95 border border-cyan-500/40 shadow-2xl p-4 z-50"
              >
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <h4 className="text-xs font-mono font-bold uppercase text-white">
                      Inventory Alerts ({alerts.length})
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAlertOpen(false);
                      navigate('/inventory');
                    }}
                    className="text-[11px] font-mono text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    View All <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                <div className="mt-3 max-h-64 overflow-y-auto space-y-2.5 pr-1">
                  {alerts.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400">
                      No stock anomalies detected. All reserves nominal.
                    </div>
                  ) : (
                    alerts.slice(0, 5).map((alert) => (
                      <div
                        key={alert.id}
                        onClick={() => {
                          setIsAlertOpen(false);
                          navigate('/inventory');
                        }}
                        className={`
                          p-2.5 rounded-xl border text-xs cursor-pointer transition-colors
                          ${
                            alert.severity === 'critical'
                              ? 'bg-rose-950/40 border-rose-500/30 hover:bg-rose-900/30 text-rose-200'
                              : 'bg-amber-950/40 border-amber-500/30 hover:bg-amber-900/30 text-amber-200'
                          }
                        `}
                      >
                        <div className="flex items-center gap-2 font-bold">
                          {alert.severity === 'critical' ? (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span className="truncate">{alert.name}</span>
                        </div>
                        <p className="text-[11px] opacity-80 mt-1 pl-6">
                          {alert.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User Card */}
        <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-white/10">
          <div className="text-right">
            <div className="text-xs font-bold text-white tracking-wide">
              {profile?.full_name || user?.email || 'Store Manager'}
            </div>
            <div className="text-[10px] font-mono text-cyan-400 uppercase">
              {profile?.role || 'Staff'}
            </div>
          </div>
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt="Avatar"
              className="w-9 h-9 rounded-xl object-cover border border-cyan-400/50"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500/30 to-pink-500/30 border border-cyan-400/50 flex items-center justify-center font-mono text-xs font-bold text-cyan-200">
              {(profile?.full_name || user?.email || 'OP').slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        {/* Logout Button */}
        <motion.button
          whileHover={{ scale: 1.05, x: 2 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleLogout}
          title="Disconnect Session"
          className="p-2.5 rounded-xl bg-navy-900/60 border border-white/10 hover:border-rose-500/50 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all flex items-center gap-1.5 focus:outline-none"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden xl:inline text-xs font-semibold">Exit</span>
        </motion.button>
      </div>
    </header>
  );
};

export default TopBar;
