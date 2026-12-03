import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Building2,
  BarChart3,
  Plus,
  Edit2,
  Trash2,
  History,
  Download,
  Printer,
  Search,
  Phone,
  Mail,
  MapPin,
  Inbox,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import useRelationshipsStore from '../stores/relationshipsStore';
import PageTransition from '../components/ui/PageTransition';
import GlassCard from '../components/ui/GlassCard';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import Modal from '../components/ui/Modal';

export const RelationshipsPage = () => {
  const { isAdmin, profile } = useAuthStore();
  const {
    customers,
    suppliers,
    reportData,
    reportLoading,
    hydrated,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    fetchCustomerHistory,
    fetchSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    fetchSupplierHistory,
    fetchPeriodicReport,
  } = useRelationshipsStore();

  const [activeTab, setActiveTab] = useState('customers'); // 'customers' | 'suppliers' | 'reports'
  const [searchQuery, setSearchQuery] = useState('');

  // CRUD Modal State
  const [formOpen, setFormOpen] = useState(false);
  const [entityType, setEntityType] = useState('customer'); // 'customer' | 'supplier'
  const [editingEntity, setEditingEntity] = useState(null);
  const [formFields, setFormFields] = useState({
    name: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    tax_id: '',
    payment_terms: 'Net 30',
    notes: '',
  });

  // Transaction History Drawer/Modal
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTitle, setHistoryTitle] = useState('');
  const [historySummary, setHistorySummary] = useState({ count: 0, total: 0 });
  const [historyOrders, setHistoryOrders] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Reports Filter State
  const [granularity, setGranularity] = useState('daily'); // 'daily' | 'monthly' | 'yearly'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (!hydrated && customers.length === 0 && suppliers.length === 0) {
      fetchCustomers();
      fetchSuppliers();
    }
  }, [hydrated, customers.length, suppliers.length, fetchCustomers, fetchSuppliers]);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchPeriodicReport({ granularity, startDate, endDate });
    }
  }, [activeTab, granularity, startDate, endDate]);

  const openCreateModal = (type) => {
    setEntityType(type);
    setEditingEntity(null);
    setFormFields({
      name: '',
      contact_person: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      tax_id: '',
      payment_terms: 'Net 30',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (type, item) => {
    setEntityType(type);
    setEditingEntity(item);
    setFormFields({
      name: item.name || '',
      contact_person: item.contact_person || '',
      email: item.email || '',
      phone: item.phone || '',
      address: item.address || '',
      city: item.city || '',
      tax_id: item.tax_id || '',
      payment_terms: item.payment_terms || 'Net 30',
      notes: item.notes || '',
    });
    setFormOpen(true);
  };

  const handleSaveEntity = async (e) => {
    e.preventDefault();
    if (!formFields.name.trim()) {
      toast.error('Name is required.');
      return;
    }

    try {
      if (entityType === 'customer') {
        const payload = {
          name: formFields.name.trim(),
          email: formFields.email.trim() || null,
          phone: formFields.phone.trim() || null,
          address: formFields.address.trim() || null,
          city: formFields.city.trim() || null,
          tax_id: formFields.tax_id.trim() || null,
          notes: formFields.notes.trim() || null,
          ...(editingEntity ? {} : { created_by: profile?.id || null }),
        };
        if (editingEntity) {
          await updateCustomer(editingEntity.id, payload);
          toast.success('Customer record updated.');
        } else {
          await createCustomer(payload);
          toast.success('Customer registered.');
        }
      } else {
        const payload = {
          name: formFields.name.trim(),
          contact_person: formFields.contact_person.trim() || null,
          email: formFields.email.trim() || null,
          phone: formFields.phone.trim() || null,
          address: formFields.address.trim() || null,
          city: formFields.city.trim() || null,
          tax_id: formFields.tax_id.trim() || null,
          payment_terms: formFields.payment_terms.trim() || 'Net 30',
          notes: formFields.notes.trim() || null,
          ...(editingEntity ? {} : { created_by: profile?.id || null }),
        };
        if (editingEntity) {
          await updateSupplier(editingEntity.id, payload);
          toast.success('Supplier record updated.');
        } else {
          await createSupplier(payload);
          toast.success('Supplier registered.');
        }
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(err.message || 'Operation failed.');
    }
  };

  const handleDeleteEntity = async (type, id, name) => {
    if (!window.confirm(`Delete ${type} "${name}"? Existing invoices/POs will retain their ledger totals.`)) {
      return;
    }
    try {
      if (type === 'customer') {
        await deleteCustomer(id);
        toast.success('Customer deleted.');
      } else {
        await deleteSupplier(id);
        toast.success('Supplier deleted.');
      }
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  const handleViewHistory = async (type, item) => {
    setHistoryTitle(`${item.name} — ${type === 'customer' ? 'Sales History' : 'Purchase History'}`);
    setHistoryOrders([]);
    setHistorySummary({ count: 0, total: 0 });
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      if (type === 'customer') {
        const res = await fetchCustomerHistory(item.id);
        setHistoryOrders(res.orders || []);
        setHistorySummary({ count: (res.orders || []).length, total: res.totalSpent || 0 });
      } else {
        const res = await fetchSupplierHistory(item.id);
        setHistoryOrders(res.orders || []);
        setHistorySummary({ count: (res.orders || []).length, total: res.totalPurchased || 0 });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to fetch history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return customers;
    const q = searchQuery.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const filteredSuppliers = useMemo(() => {
    if (!searchQuery.trim()) return suppliers;
    const q = searchQuery.toLowerCase();
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.contact_person || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
    );
  }, [suppliers, searchQuery]);

  // CSV Export from real reportData
  const handleExportCsv = () => {
    const periods = reportData?.periods || [];
    if (!periods.length) {
      toast.error('No report records to export.');
      return;
    }
    const headers = [
      'Period',
      'Sales Count',
      'Sales Revenue ($)',
      'COGS ($)',
      'Gross Profit ($)',
      'Purchase Count',
      'Purchase Spend ($)',
      'Net Cash Flow ($)',
    ];
    const csvRows = [
      headers.join(','),
      ...periods.map((r) =>
        [
          r.period,
          r.sales_count,
          r.sales_revenue.toFixed(2),
          r.cogs.toFixed(2),
          r.gross_profit.toFixed(2),
          r.purchase_count,
          r.purchase_spend.toFixed(2),
          r.net_cash_flow.toFixed(2),
        ].join(',')
      ),
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexus_${granularity}_financial_report.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${granularity} CSV report.`);
  };

  // Printable PDF Report
  const handlePrintPdf = () => {
    const periods = reportData?.periods || [];
    if (!periods.length) {
      toast.error('No report records to print.');
      return;
    }
    const summary = reportData.summary || {};
    const rowsHtml = periods
      .map(
        (r) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>${r.period}</strong></td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${r.sales_count}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${r.sales_revenue.toFixed(2)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${r.cogs.toFixed(2)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${r.gross_profit.toFixed(2)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${r.purchase_count}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${r.purchase_spend.toFixed(2)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${r.net_cash_flow.toFixed(2)}</td>
      </tr>`
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>NEXUS Financial Report (${granularity.toUpperCase()})</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; }
          h1 { margin: 0 0 6px; font-size: 20px; }
          .sub { color: #475569; font-size: 12px; margin-bottom: 20px; }
          .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
          .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; background: #f8fafc; }
          .card .lbl { font-size: 10px; text-transform: uppercase; color: #64748b; }
          .card .val { font-size: 16px; font-weight: 800; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #0f172a; color: #fff; text-align: left; padding: 9px 8px; }
        </style>
      </head>
      <body>
        <h1>NEXUS RETAIL // ${granularity.toUpperCase()} FINANCIAL REPORT</h1>
        <div class="sub">Generated: ${new Date().toLocaleString()} ${startDate ? `| From: ${startDate}` : ''} ${endDate ? `| To: ${endDate}` : ''}</div>
        <div class="cards">
          <div class="card"><div class="lbl">Sales Revenue</div><div class="val">$${Number(summary.total_sales_revenue || 0).toFixed(2)}</div></div>
          <div class="card"><div class="lbl">Gross Profit</div><div class="val">$${Number(summary.total_gross_profit || 0).toFixed(2)}</div></div>
          <div class="card"><div class="lbl">Purchase Spend</div><div class="val">$${Number(summary.total_purchase_spend || 0).toFixed(2)}</div></div>
          <div class="card"><div class="lbl">Net Cash Flow</div><div class="val">$${Number(summary.net_cash_flow || 0).toFixed(2)}</div></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th style="text-align:center;">Sales #</th>
              <th style="text-align:right;">Revenue</th>
              <th style="text-align:right;">COGS</th>
              <th style="text-align:right;">Gross Profit</th>
              <th style="text-align:center;">Purchases #</th>
              <th style="text-align:right;">Purchase Spend</th>
              <th style="text-align:right;">Net Cash Flow</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;
    const win = window.open('', '_blank', 'width=920,height=720');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const summary = reportData?.summary || {
    total_sales_revenue: 0,
    total_cogs: 0,
    total_gross_profit: 0,
    gross_margin_pct: 0,
    total_purchase_spend: 0,
    net_cash_flow: 0,
    sales_count: 0,
    purchases_count: 0,
  };

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Header HUD */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-pink-400 uppercase tracking-widest">
              <Users className="w-3.5 h-3.5 text-pink-400" />
              Module 5 // Customers, Suppliers & Periodic Reports
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              Relationships & Financial Statements
            </h1>
          </div>

          <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex flex-wrap items-center gap-1">
            {[
              { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
              { id: 'suppliers', label: `Suppliers (${suppliers.length})`, icon: Building2 },
              { id: 'reports', label: 'Daily / Monthly / Yearly Reports', icon: BarChart3 },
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

        <AnimatePresence mode="wait">
          {(activeTab === 'customers' || activeTab === 'suppliers') && (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-5"
            >
              {/* Controls Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl glass-panel">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${activeTab} by name, phone, email...`}
                    className="w-full pl-10 pr-4 py-2 rounded-xl glass-input text-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => openCreateModal(activeTab === 'customers' ? 'customer' : 'supplier')}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl cyber-button-primary text-xs font-mono font-bold uppercase flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register {activeTab === 'customers' ? 'Customer' : 'Supplier'}</span>
                </button>
              </div>

              {/* Directory Grid or Empty State */}
              {(activeTab === 'customers' ? filteredCustomers : filteredSuppliers).length === 0 ? (
                <div className="p-12 rounded-3xl glass-panel border border-cyan-500/20 text-center space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 mx-auto flex items-center justify-center text-cyan-400">
                    <Inbox className="w-8 h-8 animate-pulse" />
                  </div>
                  <h3 className="text-xl font-bold font-mono text-white">
                    No {activeTab === 'customers' ? 'Customers' : 'Suppliers'} Registered Yet
                  </h3>
                  <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                    All directory records start completely empty. Add your shop&apos;s real{' '}
                    {activeTab} to track invoices, purchase orders, and account history.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateModal(activeTab === 'customers' ? 'customer' : 'supplier')}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-pink-500 text-black font-mono font-bold text-xs"
                  >
                    + Register First {activeTab === 'customers' ? 'Customer' : 'Supplier'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(activeTab === 'customers' ? filteredCustomers : filteredSuppliers).map((item) => {
                    const typeSingular = activeTab === 'customers' ? 'customer' : 'supplier';
                    return (
                      <GlassCard key={item.id} gradient={typeSingular === 'customer' ? 'cyan' : 'purple'}>
                        <div className="flex flex-col justify-between h-full space-y-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="text-base font-bold text-white">{item.name}</h3>
                                {item.contact_person && (
                                  <div className="text-[11px] font-mono text-purple-300">
                                    Contact: {item.contact_person}
                                  </div>
                                )}
                              </div>
                              {item.payment_terms && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/5 border border-white/10 text-slate-300">
                                  {item.payment_terms}
                                </span>
                              )}
                            </div>

                            <div className="mt-3 space-y-1.5 text-xs font-mono text-slate-300">
                              {item.phone && (
                                <div className="flex items-center gap-2">
                                  <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  <span>{item.phone}</span>
                                </div>
                              )}
                              {item.email && (
                                <div className="flex items-center gap-2">
                                  <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  <span className="truncate">{item.email}</span>
                                </div>
                              )}
                              {(item.address || item.city) && (
                                <div className="flex items-center gap-2">
                                  <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  <span className="truncate">
                                    {[item.address, item.city].filter(Boolean).join(', ')}
                                  </span>
                                </div>
                              )}
                              {item.tax_id && (
                                <div className="text-[11px] text-slate-400">Tax ID: {item.tax_id}</div>
                              )}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleViewHistory(typeSingular, item)}
                              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 text-xs font-mono flex items-center gap-1.5"
                            >
                              <History className="w-3.5 h-3.5" />
                              <span>History</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(typeSingular, item)}
                                className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white"
                                title="Edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntity(typeSingular, item.id, item.name)}
                                  className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </GlassCard>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'reports' && (
            <motion.div
              key="tab-reports"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              {/* Report Filter & Export Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl glass-panel">
                <div className="flex flex-wrap items-center gap-2">
                  {['daily', 'monthly', 'yearly'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase transition-all ${
                        granularity === g
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                          : 'bg-navy-950/60 text-slate-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {g}
                    </button>
                  ))}

                  <div className="flex items-center gap-2 ml-2">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg glass-input text-xs font-mono"
                    />
                    <span className="text-xs font-mono text-slate-400">to</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg glass-input text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono font-bold flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>PDF / Print</span>
                  </button>
                </div>
              </div>

              {/* Financial KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <GlassCard gradient="cyan" hoverEffect={false}>
                  <p className="text-[11px] font-mono uppercase text-cyan-300">Sales Revenue</p>
                  <div className="text-2xl font-black font-mono text-white mt-1">
                    <AnimatedCounter value={summary.total_sales_revenue} prefix="$" decimals={2} />
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">
                    {summary.sales_count} completed invoices
                  </p>
                </GlassCard>

                <GlassCard gradient="emerald" hoverEffect={false}>
                  <p className="text-[11px] font-mono uppercase text-emerald-300">Gross Profit</p>
                  <div className="text-2xl font-black font-mono text-emerald-400 mt-1">
                    <AnimatedCounter value={summary.total_gross_profit} prefix="$" decimals={2} />
                  </div>
                  <p className="text-[11px] font-mono text-emerald-300 mt-1">
                    Margin: {summary.gross_margin_pct}%
                  </p>
                </GlassCard>

                <GlassCard gradient="purple" hoverEffect={false}>
                  <p className="text-[11px] font-mono uppercase text-purple-300">Purchase Spend</p>
                  <div className="text-2xl font-black font-mono text-purple-300 mt-1">
                    <AnimatedCounter value={summary.total_purchase_spend} prefix="$" decimals={2} />
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">
                    {summary.purchases_count} purchase orders
                  </p>
                </GlassCard>

                <GlassCard gradient="amber" hoverEffect={false}>
                  <p className="text-[11px] font-mono uppercase text-amber-300">Net Cash Flow</p>
                  <div className="text-2xl font-black font-mono text-white mt-1">
                    <AnimatedCounter value={summary.net_cash_flow} prefix="$" decimals={2} />
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">Revenue minus PO spend</p>
                </GlassCard>
              </div>

              {/* Chart & Periodic Table or Empty State */}
              {!reportLoading && !reportData?.has_data ? (
                <div className="p-12 rounded-3xl glass-panel border border-cyan-500/20 text-center space-y-3">
                  <FileSpreadsheet className="w-10 h-10 text-cyan-400 mx-auto animate-pulse" />
                  <h3 className="text-xl font-bold font-mono text-white">
                    No Financial Records for {granularity.toUpperCase()} Report
                  </h3>
                  <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                    Reports strictly reflect real sales and purchase transactions. Record POS invoices or
                    purchase orders in the Transactions module to generate financial breakdowns.
                  </p>
                </div>
              ) : (
                <>
                  <div className="glass-panel p-5 rounded-2xl border border-cyan-500/20">
                    <h3 className="text-sm font-mono font-bold uppercase text-white mb-4">
                      {granularity.toUpperCase()} Revenue, Purchase Spend &amp; Gross Profit
                    </h3>
                    <div className="w-full h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={reportData?.periods || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e295d" />
                          <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                          <YAxis stroke="#94a3b8" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0a0e27',
                              borderColor: '#00d4ff',
                              borderRadius: '12px',
                              fontSize: '12px',
                            }}
                          />
                          <Legend />
                          <Bar dataKey="sales_revenue" name="Sales Revenue ($)" fill="#00d4ff" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="gross_profit" name="Gross Profit ($)" fill="#00ff88" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="purchase_spend" name="Purchase Spend ($)" fill="#b537f2" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl glass-panel border border-white/10">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-navy-950/80 text-cyan-400 border-b border-white/10">
                          <tr>
                            <th className="py-3.5 px-4">Period</th>
                            <th className="py-3.5 px-4 text-center">Sales Orders</th>
                            <th className="py-3.5 px-4 text-right">Sales Revenue</th>
                            <th className="py-3.5 px-4 text-right">COGS</th>
                            <th className="py-3.5 px-4 text-right">Gross Profit</th>
                            <th className="py-3.5 px-4 text-center">Purchase Orders</th>
                            <th className="py-3.5 px-4 text-right">Purchase Spend</th>
                            <th className="py-3.5 px-4 text-right">Net Cash Flow</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-200">
                          {(reportData?.periods || []).map((row) => (
                            <tr key={row.period} className="hover:bg-white/5">
                              <td className="py-3 px-4 font-bold text-white">{row.period}</td>
                              <td className="py-3 px-4 text-center">{row.sales_count}</td>
                              <td className="py-3 px-4 text-right text-cyan-300">
                                ${row.sales_revenue.toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-right text-slate-400">
                                ${row.cogs.toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-emerald-400">
                                ${row.gross_profit.toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-center">{row.purchase_count}</td>
                              <td className="py-3 px-4 text-right text-purple-300">
                                ${row.purchase_spend.toFixed(2)}
                              </td>
                              <td
                                className={`py-3 px-4 text-right font-bold ${
                                  row.net_cash_flow >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                ${row.net_cash_flow.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Customer / Supplier Create & Edit Modal */}
        <Modal
          isOpen={formOpen}
          onClose={() => setFormOpen(false)}
          title={`${editingEntity ? 'Edit' : 'Register'} ${entityType === 'customer' ? 'Customer' : 'Supplier'}`}
          subtitle="Saved directly to Supabase PostgreSQL directory"
        >
          <form onSubmit={handleSaveEntity} className="space-y-4 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 uppercase mb-1">
                  {entityType === 'customer' ? 'Customer Name *' : 'Supplier / Company Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={formFields.name}
                  onChange={(e) => setFormFields({ ...formFields, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>

              {entityType === 'supplier' ? (
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={formFields.contact_person}
                    onChange={(e) => setFormFields({ ...formFields, contact_person: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={formFields.phone}
                    onChange={(e) => setFormFields({ ...formFields, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 uppercase mb-1">Email</label>
                <input
                  type="email"
                  value={formFields.email}
                  onChange={(e) => setFormFields({ ...formFields, email: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>
              {entityType === 'supplier' ? (
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={formFields.phone}
                    onChange={(e) => setFormFields({ ...formFields, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Tax / GST ID</label>
                  <input
                    type="text"
                    value={formFields.tax_id}
                    onChange={(e) => setFormFields({ ...formFields, tax_id: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 uppercase mb-1">Address</label>
                <input
                  type="text"
                  value={formFields.address}
                  onChange={(e) => setFormFields({ ...formFields, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-300 uppercase mb-1">City</label>
                <input
                  type="text"
                  value={formFields.city}
                  onChange={(e) => setFormFields({ ...formFields, city: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>
            </div>

            {entityType === 'supplier' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={formFields.payment_terms}
                    onChange={(e) => setFormFields({ ...formFields, payment_terms: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 uppercase mb-1">Tax / GST ID</label>
                  <input
                    type="text"
                    value={formFields.tax_id}
                    onChange={(e) => setFormFields({ ...formFields, tax_id: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-slate-300 uppercase mb-1">Notes</label>
              <textarea
                rows="2"
                value={formFields.notes}
                onChange={(e) => setFormFields({ ...formFields, notes: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl cyber-button-primary font-bold">
                {editingEntity ? 'Update Record' : 'Save Record'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Transaction History Modal */}
        <Modal
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title={historyTitle}
          subtitle={`${historySummary.count} Transaction(s) • Total Value: $${historySummary.total.toFixed(2)}`}
          maxWidth="max-w-3xl"
        >
          {historyLoading ? (
            <div className="py-10 text-center text-xs font-mono text-cyan-400">
              Loading transaction history...
            </div>
          ) : historyOrders.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono text-slate-400">
              No transactions recorded yet for this account.
            </div>
          ) : (
            <div className="space-y-3">
              {historyOrders.map((ord) => {
                const ref = ord.invoice_number || ord.purchase_number;
                const dt = new Date(ord.sale_date || ord.purchase_date).toLocaleString();
                const items = ord.sale_items || ord.purchase_items || [];
                return (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 text-xs font-mono space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-cyan-300">{ref}</span>
                      <span className="text-slate-400">{dt}</span>
                      <span className="font-bold text-emerald-400">
                        ${Number(ord.total_amount || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {items
                        .map((i) => `${i.products?.name || `#${i.product_id}`} × ${i.quantity}`)
                        .join(' | ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Modal>
      </div>
    </PageTransition>
  );
};

export default RelationshipsPage;
