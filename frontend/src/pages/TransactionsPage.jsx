import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart,
  PackagePlus,
  Receipt,
  Plus,
  Minus,
  Trash2,
  Search,
  AlertTriangle,
  CheckCircle2,
  Printer,
  UserPlus,
  Building2,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  Inbox,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import useCatalogueStore from '../stores/catalogueStore';
import useRelationshipsStore from '../stores/relationshipsStore';
import useTransactionsStore from '../stores/transactionsStore';
import PageTransition from '../components/ui/PageTransition';
import GlassCard from '../components/ui/GlassCard';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import Modal from '../components/ui/Modal';
import InvoiceModal from '../components/ui/InvoiceModal';

export const TransactionsPage = () => {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const { products, hydrated: productsHydrated, fetchProducts } = useCatalogueStore();
  const {
    customers,
    suppliers,
    hydrated: relationshipsHydrated,
    fetchCustomers,
    fetchSuppliers,
    createCustomer,
    createSupplier,
  } = useRelationshipsStore();
  const {
    sales,
    purchases,
    hydrated: txHydrated,
    submitting,
    lastAlerts,
    fetchSales,
    fetchPurchases,
    recordSale,
    recordPurchase,
  } = useTransactionsStore();

  const [activeTab, setActiveTab] = useState('pos'); // 'pos' | 'purchase' | 'ledger'
  const [ledgerFilter, setLedgerFilter] = useState('sales'); // 'sales' | 'purchases'
  const [productQuery, setProductQuery] = useState('');
  const [ledgerQuery, setLedgerQuery] = useState('');

  // POS Sale Cart State
  const [saleCart, setSaleCart] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [saleTaxRate, setSaleTaxRate] = useState('0');
  const [saleDiscount, setSaleDiscount] = useState('0');
  const [salePaymentMethod, setSalePaymentMethod] = useState('cash');
  const [salePaymentStatus, setSalePaymentStatus] = useState('paid');
  const [saleNotes, setSaleNotes] = useState('');

  // Purchase Order Cart State
  const [purchaseCart, setPurchaseCart] = useState([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [purchTaxRate, setPurchTaxRate] = useState('0');
  const [purchDiscount, setPurchDiscount] = useState('0');
  const [purchPaymentMethod, setPurchPaymentMethod] = useState('bank_transfer');
  const [purchNotes, setPurchNotes] = useState('');

  // Invoice Modal State
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [activeInvoiceType, setActiveInvoiceType] = useState('sale');

  // Quick Add Party Modals
  const [quickPartyType, setQuickPartyType] = useState(null); // 'customer' | 'supplier' | null
  const [quickPartyName, setQuickPartyName] = useState('');
  const [quickPartyPhone, setQuickPartyPhone] = useState('');
  const [quickPartyEmail, setQuickPartyEmail] = useState('');

  useEffect(() => {
    if (!productsHydrated && products.length === 0) fetchProducts();
    if (!relationshipsHydrated && customers.length === 0 && suppliers.length === 0) {
      fetchCustomers();
      fetchSuppliers();
    }
    if (!txHydrated && sales.length === 0 && purchases.length === 0) {
      fetchSales();
      fetchPurchases();
    }
  }, [
    productsHydrated, products.length, fetchProducts,
    relationshipsHydrated, customers.length, suppliers.length, fetchCustomers, fetchSuppliers,
    txHydrated, sales.length, purchases.length, fetchSales, fetchPurchases,
  ]);

  const filteredProducts = useMemo(() => {
    if (!productQuery.trim()) return products;
    const q = productQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productQuery]);

  // --- POS CART HELPERS ---
  const addToSaleCart = (prod) => {
    if (prod.stock <= 0) {
      toast.error(`${prod.name} is currently out of stock.`);
      return;
    }
    setSaleCart((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        if (existing.quantity + 1 > prod.stock) {
          toast.error(`Only ${prod.stock} units available for ${prod.name}.`);
          return prev;
        }
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          maxStock: prod.stock,
          quantity: 1,
          unitPrice: Number(prod.price) || 0,
        },
      ];
    });
  };

  const updateSaleQty = (productId, nextQty) => {
    if (nextQty <= 0) {
      setSaleCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setSaleCart((prev) =>
      prev.map((i) => {
        if (i.productId !== productId) return i;
        if (nextQty > i.maxStock) {
          toast.error(`Cannot exceed available stock (${i.maxStock}).`);
          return i;
        }
        return { ...i, quantity: nextQty };
      })
    );
  };

  const saleSubtotal = saleCart.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const saleDiscountVal = Math.max(0, parseFloat(saleDiscount) || 0);
  const saleTaxRateVal = Math.max(0, parseFloat(saleTaxRate) || 0);
  const saleTaxAmt = Math.max(0, saleSubtotal - saleDiscountVal) * (saleTaxRateVal / 100);
  const saleTotal = Math.max(0, saleSubtotal - saleDiscountVal + saleTaxAmt);

  const handleSubmitSale = async (e) => {
    e.preventDefault();
    if (!saleCart.length) {
      toast.error('Add at least one product to the POS cart.');
      return;
    }

    try {
      const { sale, alerts } = await recordSale({
        customerId: selectedCustomerId || null,
        items: saleCart,
        taxRate: saleTaxRateVal,
        discountAmount: saleDiscountVal,
        paymentMethod: salePaymentMethod,
        paymentStatus: salePaymentStatus,
        notes: saleNotes,
        performedBy: profile?.id || null,
      });

      toast.success(`Sale Invoice ${sale?.invoice_number || ''} completed!`);
      if (alerts && alerts.length > 0) {
        toast.error(
          `${alerts.length} item(s) reached low/out-of-stock threshold! Check alerts.`,
          { duration: 5000 }
        );
      }

      setSaleCart([]);
      setSaleNotes('');
      setSaleDiscount('0');
      setActiveInvoice(sale);
      setActiveInvoiceType('sale');
      setInvoiceModalOpen(true);
    } catch (err) {
      toast.error(err.message || 'Failed to complete sale.');
    }
  };

  // --- PURCHASE CART HELPERS ---
  const addToPurchaseCart = (prod) => {
    setPurchaseCart((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          currentStock: prod.stock,
          quantity: 10,
          unitCost: Number(prod.costPrice || prod.price * 0.65 || 0).toFixed(2),
        },
      ];
    });
  };

  const updatePurchaseItem = (productId, field, value) => {
    setPurchaseCart((prev) =>
      prev.map((i) => {
        if (i.productId !== productId) return i;
        if (field === 'quantity') {
          const q = Math.max(1, parseInt(value, 10) || 1);
          return { ...i, quantity: q };
        }
        return { ...i, [field]: value };
      })
    );
  };

  const purchSubtotal = purchaseCart.reduce(
    (sum, i) => sum + i.quantity * (parseFloat(i.unitCost) || 0),
    0
  );
  const purchDiscountVal = Math.max(0, parseFloat(purchDiscount) || 0);
  const purchTaxRateVal = Math.max(0, parseFloat(purchTaxRate) || 0);
  const purchTaxAmt = Math.max(0, purchSubtotal - purchDiscountVal) * (purchTaxRateVal / 100);
  const purchTotal = Math.max(0, purchSubtotal - purchDiscountVal + purchTaxAmt);

  const handleSubmitPurchase = async (e) => {
    e.preventDefault();
    if (!purchaseCart.length) {
      toast.error('Add at least one product to the Purchase Order.');
      return;
    }

    try {
      const created = await recordPurchase({
        supplierId: selectedSupplierId || null,
        items: purchaseCart.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity),
          unitCost: parseFloat(i.unitCost) || 0,
        })),
        taxRate: purchTaxRateVal,
        discountAmount: purchDiscountVal,
        paymentMethod: purchPaymentMethod,
        notes: purchNotes,
        performedBy: profile?.id || null,
      });

      toast.success(`Purchase Order ${created?.purchase_number || ''} recorded & stock replenished!`);
      setPurchaseCart([]);
      setPurchNotes('');
      setPurchDiscount('0');
      setActiveInvoice(created);
      setActiveInvoiceType('purchase');
      setInvoiceModalOpen(true);
    } catch (err) {
      toast.error(err.message || 'Failed to save purchase order.');
    }
  };

  const handleQuickAddParty = async (e) => {
    e.preventDefault();
    if (!quickPartyName.trim()) return;
    try {
      if (quickPartyType === 'customer') {
        const created = await createCustomer({
          name: quickPartyName.trim(),
          phone: quickPartyPhone.trim() || null,
          email: quickPartyEmail.trim() || null,
        });
        setSelectedCustomerId(String(created.id));
        toast.success(`Customer "${created.name}" registered.`);
      } else if (quickPartyType === 'supplier') {
        const created = await createSupplier({
          name: quickPartyName.trim(),
          phone: quickPartyPhone.trim() || null,
          email: quickPartyEmail.trim() || null,
        });
        setSelectedSupplierId(String(created.id));
        toast.success(`Supplier "${created.name}" registered.`);
      }
      setQuickPartyType(null);
      setQuickPartyName('');
      setQuickPartyPhone('');
      setQuickPartyEmail('');
    } catch (err) {
      toast.error(err.message || 'Failed to register record.');
    }
  };

  const totalSalesRev = sales.reduce((acc, s) => acc + (parseFloat(s.total_amount) || 0), 0);
  const totalPurchaseSpend = purchases.reduce((acc, p) => acc + (parseFloat(p.total_amount) || 0), 0);

  const visibleLedgerRows = useMemo(() => {
    const source = ledgerFilter === 'sales' ? sales : purchases;
    if (!ledgerQuery.trim()) return source;
    const q = ledgerQuery.toLowerCase();
    return source.filter((row) => {
      const ref = (row.invoice_number || row.purchase_number || '').toLowerCase();
      const party = (row.customers?.name || row.suppliers?.name || '').toLowerCase();
      return ref.includes(q) || party.includes(q);
    });
  }, [ledgerFilter, sales, purchases, ledgerQuery]);

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Top Header & Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest">
              <Receipt className="w-3.5 h-3.5 text-cyan-accent" />
              Module 4 // POS Billing, Purchases & Invoices
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              Transactions & Billing Terminal
            </h1>
          </div>

          <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex flex-wrap items-center gap-1">
            {[
              { id: 'pos', label: 'POS Billing', icon: ShoppingCart },
              { id: 'purchase', label: 'Purchase Stock In', icon: PackagePlus },
              { id: 'ledger', label: `History (${sales.length + purchases.length})`, icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-semibold transition-all ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Immediate Low-Stock / Out-of-Stock Alert Strip after Sale */}
        {lastAlerts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-2xl bg-rose-950/50 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 animate-pulse" />
              <div className="text-xs font-mono">
                <div className="font-bold text-rose-300 uppercase">
                  Automated Stock Threshold Triggered ({lastAlerts.length})
                </div>
                <div className="text-slate-300 mt-0.5">
                  {lastAlerts
                    .map((a) => `${a.product_name} (${a.quantity} left / min ${a.low_stock_threshold})`)
                    .join(' • ')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('purchase')}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-mono font-bold text-rose-200 hover:bg-rose-500/30 shrink-0"
            >
              Restock Now
            </button>
          </motion.div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard gradient="cyan" hoverEffect={false}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-cyan-300">Sales Invoices</p>
                <div className="text-2xl font-black font-mono text-white mt-1">
                  <AnimatedCounter value={sales.length} />
                </div>
              </div>
              <ArrowUpRight className="w-6 h-6 text-cyan-400" />
            </div>
          </GlassCard>

          <GlassCard gradient="emerald" hoverEffect={false}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-emerald-300">Sales Revenue</p>
                <div className="text-2xl font-black font-mono text-emerald-400 mt-1">
                  <AnimatedCounter value={totalSalesRev} prefix="$" decimals={2} />
                </div>
              </div>
              <Receipt className="w-6 h-6 text-emerald-400" />
            </div>
          </GlassCard>

          <GlassCard gradient="purple" hoverEffect={false}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-purple-300">Purchase Orders</p>
                <div className="text-2xl font-black font-mono text-white mt-1">
                  <AnimatedCounter value={purchases.length} />
                </div>
              </div>
              <ArrowDownLeft className="w-6 h-6 text-purple-400" />
            </div>
          </GlassCard>

          <GlassCard gradient="amber" hoverEffect={false}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-amber-300">Restock Spend</p>
                <div className="text-2xl font-black font-mono text-amber-400 mt-1">
                  <AnimatedCounter value={totalPurchaseSpend} prefix="$" decimals={2} />
                </div>
              </div>
              <PackagePlus className="w-6 h-6 text-amber-400" />
            </div>
          </GlassCard>
        </div>

        {/* Tab Workspace */}
        <AnimatePresence mode="wait">
          {activeTab === 'pos' && (
            <motion.div
              key="tab-pos"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Product Catalog Selector */}
              <div className="lg:col-span-7 glass-panel p-5 rounded-2xl border border-cyan-500/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-mono font-bold uppercase text-white">
                    Select Products to Bill
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-cyan-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Filter SKU or item..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl glass-input text-xs"
                    />
                  </div>
                </div>

                {products.length === 0 ? (
                  <div className="py-14 text-center space-y-3 border border-dashed border-cyan-500/30 rounded-2xl bg-navy-950/50">
                    <Inbox className="w-10 h-10 text-cyan-400 mx-auto animate-pulse" />
                    <div className="text-sm font-mono font-bold text-white">No Products Available for Billing</div>
                    <p className="text-xs font-mono text-slate-400 max-w-sm mx-auto">
                      Catalogue starts completely empty. Register products first before recording POS sales.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/catalogue')}
                      className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono"
                    >
                      Go to Catalogue
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                    {filteredProducts.map((prod) => {
                      const outOfStock = prod.stock <= 0;
                      const lowStock = prod.stock > 0 && prod.stock <= (prod.threshold || 10);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToSaleCart(prod)}
                          className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            outOfStock
                              ? 'bg-navy-950/40 border-rose-500/20 opacity-50 cursor-not-allowed'
                              : 'bg-navy-950/70 border-white/10 hover:border-cyan-400/60 hover:bg-cyan-500/5 active:scale-[0.99]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-white line-clamp-1">{prod.name}</div>
                              <div className="text-[10px] font-mono text-cyan-400">{prod.sku}</div>
                            </div>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                                outOfStock
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : lowStock
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-emerald-500/20 text-emerald-400'
                              }`}
                            >
                              {prod.stock} left
                            </span>
                          </div>
                          <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-xs font-mono">
                            <span className="text-emerald-400 font-bold">${Number(prod.price).toFixed(2)}</span>
                            <span className="text-cyan-300 text-[11px] flex items-center gap-1">
                              <Plus className="w-3.5 h-3.5" /> Add
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* POS Checkout Cart */}
              <form
                onSubmit={handleSubmitSale}
                className="lg:col-span-5 glass-panel p-5 rounded-2xl border border-cyan-500/30 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-cyan-accent" />
                      Active POS Invoice ({saleCart.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setQuickPartyType('customer')}
                      className="text-[11px] font-mono text-cyan-400 hover:underline flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Quick Customer
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                      Customer
                    </label>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl glass-input text-xs text-white"
                    >
                      <option value="">Walk-in Customer</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.phone ? `(${c.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Cart Lines */}
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {saleCart.length === 0 ? (
                      <div className="py-8 text-center text-xs font-mono text-slate-400 border border-dashed border-white/10 rounded-xl">
                        Cart is empty. Click products on the left to add items.
                      </div>
                    ) : (
                      saleCart.map((item) => (
                        <div
                          key={item.productId}
                          className="p-2.5 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between gap-2 text-xs font-mono"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-sans font-bold text-white truncate">{item.name}</div>
                            <div className="text-[10px] text-slate-400">
                              ${item.unitPrice.toFixed(2)} × {item.quantity} ={' '}
                              <span className="text-cyan-300 font-bold">
                                ${(item.unitPrice * item.quantity).toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateSaleQty(item.productId, item.quantity - 1)}
                              className="p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-bold text-white">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateSaleQty(item.productId, item.quantity + 1)}
                              className="p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSaleQty(item.productId, 0)}
                              className="p-1 rounded bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 ml-1"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Tax, Discount & Payment */}
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Tax Rate (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={saleTaxRate}
                        onChange={(e) => setSaleTaxRate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Discount ($)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={saleDiscount}
                        onChange={(e) => setSaleDiscount(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Payment Method</label>
                      <select
                        value={salePaymentMethod}
                        onChange={(e) => setSalePaymentMethod(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl glass-input text-xs text-white"
                      >
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="upi">UPI / QR</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="credit">Store Credit</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Payment Status</label>
                      <select
                        value={salePaymentStatus}
                        onChange={(e) => setSalePaymentStatus(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl glass-input text-xs text-white"
                      >
                        <option value="paid">Paid</option>
                        <option value="partial">Partial</option>
                        <option value="pending">Pending</option>
                      </select>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={saleNotes}
                    onChange={(e) => setSaleNotes(e.target.value)}
                    placeholder="Optional invoice notes..."
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono"
                  />
                </div>

                {/* Grand Total & Checkout */}
                <div className="pt-4 border-t border-white/10 space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal</span>
                    <span>${saleSubtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Tax ({saleTaxRateVal}%)</span>
                    <span>${saleTaxAmt.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-base font-black text-emerald-400">
                    <span>TOTAL DUE</span>
                    <span>${saleTotal.toFixed(2)}</span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || saleCart.length === 0}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500 text-black font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/25 disabled:opacity-40 flex items-center justify-center gap-2 transition-all hover:opacity-95"
                  >
                    <CheckCircle2 className="w-4 h-4 text-black" />
                    <span>{submitting ? 'Processing Sale...' : 'Complete Sale & Generate Invoice'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {activeTab === 'purchase' && (
            <motion.div
              key="tab-purchase"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Product Catalog Picker */}
              <div className="lg:col-span-7 glass-panel p-5 rounded-2xl border border-purple-500/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-mono font-bold uppercase text-white">
                    Select Products to Restock
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-purple-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Filter SKU or item..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl glass-input text-xs"
                    />
                  </div>
                </div>

                {products.length === 0 ? (
                  <div className="py-14 text-center space-y-3 border border-dashed border-purple-500/30 rounded-2xl bg-navy-950/50">
                    <Inbox className="w-10 h-10 text-purple-400 mx-auto animate-pulse" />
                    <div className="text-sm font-mono font-bold text-white">Catalogue Empty</div>
                    <p className="text-xs font-mono text-slate-400 max-w-sm mx-auto">
                      Register products in the Catalogue module before logging supplier purchase orders.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/catalogue')}
                      className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono"
                    >
                      Register First Product
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                    {filteredProducts.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => addToPurchaseCart(prod)}
                        className="p-3.5 rounded-xl border bg-navy-950/70 border-white/10 hover:border-purple-400/60 hover:bg-purple-500/5 text-left transition-all flex flex-col justify-between"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white line-clamp-1">{prod.name}</div>
                            <div className="text-[10px] font-mono text-purple-300">{prod.sku}</div>
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300">
                            In Stock: {prod.stock}
                          </span>
                        </div>
                        <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-xs font-mono">
                          <span className="text-slate-400">
                            Cost: ${Number(prod.costPrice || 0).toFixed(2)}
                          </span>
                          <span className="text-purple-300 text-[11px] flex items-center gap-1">
                            <Plus className="w-3.5 h-3.5" /> Add to PO
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Purchase Order Form */}
              <form
                onSubmit={handleSubmitPurchase}
                className="lg:col-span-5 glass-panel p-5 rounded-2xl border border-purple-500/30 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2">
                      <PackagePlus className="w-4 h-4 text-purple-400" />
                      Inbound Purchase Order ({purchaseCart.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setQuickPartyType('supplier')}
                      className="text-[11px] font-mono text-purple-300 hover:underline flex items-center gap-1"
                    >
                      <Building2 className="w-3.5 h-3.5" /> Quick Supplier
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                      Supplier / Vendor
                    </label>
                    <select
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl glass-input text-xs text-white"
                    >
                      <option value="">Direct Supplier / Unlisted</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.contact_person ? `(${s.contact_person})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {purchaseCart.length === 0 ? (
                      <div className="py-8 text-center text-xs font-mono text-slate-400 border border-dashed border-white/10 rounded-xl">
                        PO draft empty. Select products to replenish inventory.
                      </div>
                    ) : (
                      purchaseCart.map((item) => (
                        <div
                          key={item.productId}
                          className="p-2.5 rounded-xl bg-navy-950/70 border border-white/10 space-y-2 text-xs font-mono"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-sans font-bold text-white truncate">{item.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setPurchaseCart((prev) => prev.filter((i) => i.productId !== item.productId))
                              }
                              className="text-rose-400 hover:text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-[10px] text-slate-400">Qty</span>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updatePurchaseItem(item.productId, 'quantity', e.target.value)}
                                className="w-full px-2 py-1 rounded-lg glass-input text-xs"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400">Unit Cost ($)</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitCost}
                                onChange={(e) => updatePurchaseItem(item.productId, 'unitCost', e.target.value)}
                                className="w-full px-2 py-1 rounded-lg glass-input text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Tax (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={purchTaxRate}
                        onChange={(e) => setPurchTaxRate(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl glass-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Discount ($)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={purchDiscount}
                        onChange={(e) => setPurchDiscount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl glass-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1">Method</label>
                      <select
                        value={purchPaymentMethod}
                        onChange={(e) => setPurchPaymentMethod(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-xl glass-input text-xs text-white"
                      >
                        <option value="bank_transfer">Bank</option>
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="credit">Credit</option>
                      </select>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={purchNotes}
                    onChange={(e) => setPurchNotes(e.target.value)}
                    placeholder="Optional supplier receipt or batch reference..."
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono"
                  />
                </div>

                <div className="pt-4 border-t border-white/10 space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-base font-black text-purple-300">
                    <span>PO TOTAL</span>
                    <span>${purchTotal.toFixed(2)}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || purchaseCart.length === 0}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 text-black font-bold text-xs uppercase tracking-wider shadow-lg disabled:opacity-40 flex items-center justify-center gap-2 transition-all hover:opacity-95"
                  >
                    <PackagePlus className="w-4 h-4 text-black" />
                    <span>{submitting ? 'Saving PO...' : 'Record Purchase & Restock Inventory'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {activeTab === 'ledger' && (
            <motion.div
              key="tab-ledger"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl glass-panel">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('sales')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      ledgerFilter === 'sales'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sales Invoices ({sales.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerFilter('purchases')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      ledgerFilter === 'purchases'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Purchase Orders ({purchases.length})
                  </button>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-cyan-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={ledgerQuery}
                    onChange={(e) => setLedgerQuery(e.target.value)}
                    placeholder="Search invoice # or customer/supplier..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl glass-panel border border-white/10">
                {visibleLedgerRows.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <Inbox className="w-10 h-10 text-cyan-400 mx-auto animate-pulse" />
                    <div className="text-base font-mono font-bold text-white">
                      No {ledgerFilter === 'sales' ? 'Sales Invoices' : 'Purchase Orders'} Recorded Yet
                    </div>
                    <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                      All transaction logs start completely empty. Use POS Billing or Purchase Stock In to create live records.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-navy-950/80 text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-3.5 px-4">Reference #</th>
                          <th className="py-3.5 px-4">{ledgerFilter === 'sales' ? 'Customer' : 'Supplier'}</th>
                          <th className="py-3.5 px-4">Date</th>
                          <th className="py-3.5 px-4 text-center">Items</th>
                          <th className="py-3.5 px-4">Payment</th>
                          <th className="py-3.5 px-4 text-right">Total</th>
                          <th className="py-3.5 px-4 text-right">Invoice / Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-slate-200">
                        {visibleLedgerRows.map((row) => {
                          const isSaleRow = ledgerFilter === 'sales';
                          const refNum = isSaleRow ? row.invoice_number : row.purchase_number;
                          const partyName = isSaleRow
                            ? row.customers?.name || 'Walk-in Customer'
                            : row.suppliers?.name || 'Direct Supplier';
                          const lineCount = (isSaleRow ? row.sale_items : row.purchase_items)?.length || 0;
                          const dateStr = new Date(
                            isSaleRow ? row.sale_date : row.purchase_date
                          ).toLocaleString();
                          return (
                            <tr key={row.id} className="hover:bg-white/5 transition-colors">
                              <td className="py-3.5 px-4 font-bold text-cyan-300">{refNum}</td>
                              <td className="py-3.5 px-4 font-sans font-semibold text-white">{partyName}</td>
                              <td className="py-3.5 px-4 text-slate-400">{dateStr}</td>
                              <td className="py-3.5 px-4 text-center">{lineCount}</td>
                              <td className="py-3.5 px-4 uppercase text-slate-300">
                                {row.payment_method}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                                ${Number(row.total_amount || 0).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveInvoice(row);
                                    setActiveInvoiceType(isSaleRow ? 'sale' : 'purchase');
                                    setInvoiceModalOpen(true);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-300 inline-flex items-center gap-1.5"
                                >
                                  <Printer className="w-3.5 h-3.5" /> View / Print
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Printable Invoice Modal */}
        <InvoiceModal
          isOpen={invoiceModalOpen}
          onClose={() => setInvoiceModalOpen(false)}
          invoice={activeInvoice}
          type={activeInvoiceType}
        />

        {/* Quick Register Customer/Supplier Modal */}
        <Modal
          isOpen={Boolean(quickPartyType)}
          onClose={() => setQuickPartyType(null)}
          title={quickPartyType === 'customer' ? 'Quick Register Customer' : 'Quick Register Supplier'}
          subtitle="Instant directory entry linked to active transaction"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleQuickAddParty} className="space-y-4 text-xs font-mono">
            <div>
              <label className="block text-slate-300 uppercase mb-1">Name *</label>
              <input
                type="text"
                required
                value={quickPartyName}
                onChange={(e) => setQuickPartyName(e.target.value)}
                placeholder={quickPartyType === 'customer' ? 'Customer full name' : 'Supplier / company name'}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
              />
            </div>
            <div>
              <label className="block text-slate-300 uppercase mb-1">Phone</label>
              <input
                type="tel"
                value={quickPartyPhone}
                onChange={(e) => setQuickPartyPhone(e.target.value)}
                placeholder="+1 555 0100"
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
              />
            </div>
            <div>
              <label className="block text-slate-300 uppercase mb-1">Email</label>
              <input
                type="email"
                value={quickPartyEmail}
                onChange={(e) => setQuickPartyEmail(e.target.value)}
                placeholder="contact@domain.com"
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setQuickPartyType(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl cyber-button-primary font-bold">
                Save & Select
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </PageTransition>
  );
};

export default TransactionsPage;
