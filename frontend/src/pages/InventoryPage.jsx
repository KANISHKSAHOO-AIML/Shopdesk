import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Boxes,
  AlertTriangle,
  CheckCircle,
  Plus,
  Minus,
  Edit3,
  RefreshCw,
  Search,
  ArrowUpDown,
  Archive,
  BarChart2,
  Orbit,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useInventoryStore from '../stores/inventoryStore';
import useCatalogueStore from '../stores/catalogueStore';
import useShowcaseStore from '../stores/showcaseStore';
import PageTransition from '../components/ui/PageTransition';
import StatusBadge from '../components/ui/StatusBadge';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import Modal from '../components/ui/Modal';
import InventoryBars3D from '../components/three/InventoryBars3D';
import StockAlertOrbs from '../components/three/StockAlertOrbs';

const formatDateSafe = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
};

export const InventoryPage = () => {
  const navigate = useNavigate();
  const {
    inventory,
    alerts,
    stats,
    hydrated,
    loading,
    error,
    updateStock,
    fetchInventory,
    syncFromProducts,
  } = useInventoryStore();

  const { products } = useCatalogueStore();
  const { busy: showcaseBusy, loadShowcaseData } = useShowcaseStore();

  const [activeVizTab, setActiveVizTab] = useState('bars'); // 'bars' | 'orbs'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortField, setSortField] = useState('quantity');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'

  // Adjustment Modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [targetItem, setTargetItem] = useState(null);
  const [adjustQuantity, setAdjustQuantity] = useState('');
  const [adjustReason, setAdjustReason] = useState('Cycle Recount');

  // Reconcile cleanly on mount without wiping already-hydrated/showcase state
  useEffect(() => {
    if (!hydrated && inventory.length === 0) {
      fetchInventory();
    } else if (inventory.length === 0 && products.length > 0) {
      syncFromProducts(products);
    }
  }, [hydrated, inventory.length, products.length, fetchInventory, syncFromProducts, products]);

  const categoriesAvailable = useMemo(() => {
    const names = new Set(
      (inventory || [])
        .map((item) => item?.category)
        .filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [inventory]);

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
        toast.error(res?.error || 'Failed to load showcase data');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load showcase data');
    }
  };

  const handleRefreshInventory = async () => {
    await fetchInventory({ silent: false });
    toast.success('Inventory synchronized');
  };

  const handleOpenAdjust = (item) => {
    if (!item) return;
    setTargetItem(item);
    setAdjustQuantity(String(item.quantity ?? 0));
    setAdjustReason('New Supplier Batch');
    setIsAdjustModalOpen(true);
  };

  const handleQuickAdjust = async (item, delta, e) => {
    if (e) e.stopPropagation();
    const newQty = Math.max(0, (Number(item.quantity) || 0) + delta);
    try {
      await updateStock(item.productId ?? item.id, newQty, delta > 0 ? 'Quick Restock' : 'Quick Dispatch');
      toast.success(`${item.name} stock updated to ${newQty}`);
    } catch {
      toast.error('Failed to update stock');
    }
  };

  const handleConfirmAdjust = async (e) => {
    e.preventDefault();
    if (!targetItem) return;

    try {
      const qty = Math.max(0, parseInt(adjustQuantity, 10) || 0);
      await updateStock(targetItem.productId ?? targetItem.id, qty, adjustReason);
      toast.success(`Inventory updated: ${targetItem.name} set to ${qty} units.`);
      setIsAdjustModalOpen(false);
    } catch {
      toast.error('Failed to save adjustment');
    }
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  // Safe Filter & Sort (never throws on null/undefined properties)
  const filteredInventory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (inventory || [])
      .filter(Boolean)
      .filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          String(item.name || '').toLowerCase().includes(q) ||
          String(item.sku || '').toLowerCase().includes(q) ||
          String(item.category || '').toLowerCase().includes(q) ||
          String(item.warehouse || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const valA = a?.[sortField];
        const valB = b?.[sortField];
        if (sortField === 'name' || sortField === 'sku' || typeof valA === 'string' || typeof valB === 'string') {
          const strA = String(valA || '');
          const strB = String(valB || '');
          return sortOrder === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
        }
        const numA = Number(valA) || 0;
        const numB = Number(valB) || 0;
        return sortOrder === 'asc' ? numA - numB : numB - numA;
      });
  }, [inventory, statusFilter, categoryFilter, searchTerm, sortField, sortOrder]);

  const hasActiveFilters = Boolean(searchTerm.trim() || statusFilter !== 'all' || categoryFilter !== 'all');

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 uppercase tracking-widest">
              <Boxes className="w-3.5 h-3.5 text-emerald-400" />
              Real-Time Stock &amp; Shelf Matrix
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              Real-Time Inventory Operations
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRefreshInventory}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-navy-900/80 border border-white/10 hover:border-cyan-400/40 text-xs font-mono text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync Stock</span>
            </button>

            <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex items-center">
              <button
                type="button"
                onClick={() => setActiveVizTab('bars')}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                  ${activeVizTab === 'bars'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-glow-cyan'
                    : 'text-slate-400 hover:text-white'}
                `}
              >
                <BarChart2 className="w-4 h-4" />
                <span>3D Volumetrics</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveVizTab('orbs')}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                  ${activeVizTab === 'orbs'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40 shadow-glow-danger'
                    : 'text-slate-400 hover:text-white'}
                `}
              >
                <Orbit className="w-4 h-4" />
                <span>Stock Alerts ({alerts.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Error Notice Banner (if fetch reported an error while empty) */}
        {error && inventory.length === 0 && (
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Sync notice: {error}</span>
            </div>
            <button
              type="button"
              onClick={handleRefreshInventory}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white"
            >
              Retry
            </button>
          </div>
        )}

        {/* 3D Visualizer Top Section */}
        <AnimatePresence mode="wait">
          {activeVizTab === 'bars' ? (
            <motion.div
              key="viz-bars"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <InventoryBars3D inventory={inventory} />
            </motion.div>
          ) : (
            <motion.div
              key="viz-orbs"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <StockAlertOrbs alerts={alerts} onSelectAlert={handleOpenAdjust} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Summary Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl glass-card flex items-center justify-between border-cyan-500/20">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Total Stock Volume</p>
              <div className="text-2xl font-bold font-mono text-cyan-accent mt-0.5">
                <AnimatedCounter value={stats.totalUnits} />
              </div>
            </div>
            <Boxes className="w-5 h-5 text-cyan-400" />
          </div>

          <div className="p-4 rounded-xl glass-card flex items-center justify-between border-emerald-500/20">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Healthy Stock SKUs</p>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-0.5">
                <AnimatedCounter value={inventory.filter((i) => i.status === 'in_stock').length} />
              </div>
            </div>
            <CheckCircle className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="p-4 rounded-xl glass-card flex items-center justify-between border-amber-500/20">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Low Stock Warnings</p>
              <div className="text-2xl font-bold font-mono text-amber-400 mt-0.5">
                <AnimatedCounter value={stats.lowStockCount} />
              </div>
            </div>
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          </div>

          <div className="p-4 rounded-xl glass-card flex items-center justify-between border-rose-500/20">
            <div>
              <p className="text-[11px] font-mono uppercase text-slate-400">Out of Stock</p>
              <div className="text-2xl font-bold font-mono text-rose-400 mt-0.5">
                <AnimatedCounter value={stats.outOfStockCount} />
              </div>
            </div>
            <Archive className="w-5 h-5 text-rose-400 animate-pulse" />
          </div>
        </div>

        {/* Controls: Search, Category, Status, Sort */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4 p-4 rounded-xl glass-panel">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search item name, SKU, shelf..."
              className="w-full pl-10 pr-4 py-2 rounded-xl glass-input text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-navy-900/80 border border-white/10 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="all">Category: All</option>
              {categoriesAvailable.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* Filter by Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-navy-900/80 border border-white/10 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="all">Status: All Levels</option>
              <option value="in_stock">Status: In Stock</option>
              <option value="low_stock">Status: Low Stock</option>
              <option value="out_of_stock">Status: Out of Stock</option>
            </select>

            {/* Sort Field */}
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
              className="px-3 py-2 rounded-xl bg-navy-900/80 border border-white/10 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="quantity">Sort: Current Quantity</option>
              <option value="name">Sort: Product Name</option>
              <option value="sku">Sort: SKU Identifier</option>
              <option value="threshold">Sort: Reorder Threshold</option>
            </select>

            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="p-2 rounded-xl bg-navy-900/80 border border-white/10 text-cyan-400 hover:text-white"
              title="Toggle Ascending/Descending"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inventory Data Table */}
        <div className="overflow-hidden rounded-2xl glass-panel border border-cyan-500/20 shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/80 text-cyan-400/80 font-mono uppercase tracking-wider border-b border-white/10">
                <tr>
                  <th className="py-3.5 px-4">Product &amp; SKU</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Shelf / Location</th>
                  <th className="py-3.5 px-4">Stock Level</th>
                  <th className="py-3.5 px-4">Threshold</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Last Restock</th>
                  <th className="py-3.5 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono">
                {loading && inventory.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center text-cyan-300 font-mono">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-cyan-400" />
                      <div className="text-xs uppercase tracking-wider">Loading store inventory records...</div>
                    </td>
                  </tr>
                ) : filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 px-6 text-center text-slate-400 font-mono">
                      <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 mx-auto flex items-center justify-center text-cyan-400 mb-3 shadow-glow-cyan">
                        <Boxes className="w-6 h-6 animate-pulse" />
                      </div>
                      <div className="text-sm font-bold text-white uppercase tracking-wider">
                        {hasActiveFilters ? 'No Matching Inventory Items' : 'Store Inventory Empty'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed mb-5">
                        {hasActiveFilters
                          ? 'No products match the current search query or filters.'
                          : 'Products added in the Catalogue or Showcase Demo will automatically appear here with live stock alerts.'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 text-xs font-mono inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset Filters
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => navigate('/catalogue')}
                              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-semibold"
                            >
                              Go to Catalogue
                            </button>
                            <button
                              type="button"
                              onClick={handleLoadShowcase}
                              disabled={showcaseBusy}
                              className="px-4 py-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 text-xs font-mono font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                            >
                              <Sparkles className={`w-3.5 h-3.5 ${showcaseBusy ? 'animate-pulse' : ''}`} />
                              {showcaseBusy ? 'Loading Showcase...' : 'Load Showcase Data'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredInventory.map((item) => (
                    <motion.tr
                      key={item.productId ?? item.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="hover:bg-cyan-500/5 transition-colors group"
                    >
                      {/* Name & SKU */}
                      <td className="py-3.5 px-4">
                        <div className="font-sans font-bold text-white text-sm">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-cyan-400 font-mono mt-0.5">
                          {item.sku}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] border bg-navy-900/70 text-slate-200"
                          style={{ borderColor: `${item.categoryColor || '#00d4ff'}55` }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: item.categoryColor || '#00d4ff' }}
                          />
                          {item.category || 'General'}
                        </span>
                      </td>

                      {/* Shelf / Location */}
                      <td className="py-3.5 px-4 text-slate-300">
                        {item.warehouse || 'Main Shelf'}
                      </td>

                      {/* Current Stock */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold text-white">
                            {item.quantity}
                          </span>
                          <span className="text-[10px] text-slate-400">units</span>
                        </div>
                      </td>

                      {/* Threshold */}
                      <td className="py-3.5 px-4 text-slate-400">
                        {item.threshold} units
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                      </td>

                      {/* Last Restocked */}
                      <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                        {formatDateSafe(item.lastRestocked)}
                      </td>

                      {/* Quick Inline Adjustment Controls */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleQuickAdjust(item, -1, e)}
                            className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 transition-colors"
                            title="Decrease Stock (-1)"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleQuickAdjust(item, 1, e)}
                            className="p-1 rounded bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 transition-colors"
                            title="Increase Stock (+1)"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenAdjust(item)}
                            className="p-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 transition-colors flex items-center gap-1 font-sans text-[11px] font-semibold ml-1"
                            title="Adjust Stock Level"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Adjust</span>
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stock Adjustment Modal */}
        <Modal
          isOpen={isAdjustModalOpen}
          onClose={() => setIsAdjustModalOpen(false)}
          title="Update Stock Quantity"
          subtitle={targetItem ? `${targetItem.name} (${targetItem.sku})` : ''}
        >
          {targetItem && (
            <form onSubmit={handleConfirmAdjust} className="space-y-4">
              <div className="p-4 rounded-xl bg-navy-950/60 border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase">
                    CURRENT RECORDED STOCK
                  </span>
                  <div className="text-2xl font-black font-mono text-cyan-accent">
                    {targetItem.quantity} units
                  </div>
                </div>
                <StatusBadge status={targetItem.status} />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Updated Physical Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={adjustQuantity}
                  onChange={(e) => setAdjustQuantity(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-base font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Adjustment Reason
                </label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs text-white"
                >
                  <option value="Cycle Recount">Physical Stock Count Verification</option>
                  <option value="New Supplier Batch">New Supplier Restock Delivery</option>
                  <option value="Expedited Restock Request">Urgent Restock Order</option>
                  <option value="Damaged / Expired">Damaged or Expired Stock Write-off</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl cyber-button-primary text-xs font-mono uppercase font-bold"
                >
                  Save Stock Update
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </PageTransition>
  );
};

export default InventoryPage;
