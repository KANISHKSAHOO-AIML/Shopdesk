import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import { mergeRemoteWithLocal } from '../lib/storeSync';
import useTransactionsStore from './transactionsStore';

const formatPeriodKey = (isoDate, granularity) => {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  if (granularity === 'yearly') return `${year}`;
  if (granularity === 'monthly') return `${year}-${month}`;
  return `${year}-${month}-${day}`;
};

const computeClientPeriodicReport = (salesRows = [], purchasesRows = [], granularity = 'daily', startDate = '', endDate = '') => {
  const startMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null;
  const endMs = endDate ? new Date(`${endDate}T23:59:59`).getTime() : null;

  const bucketMap = new Map();
  const ensureBucket = (period) => {
    if (!bucketMap.has(period)) {
      bucketMap.set(period, {
        period,
        sales_count: 0,
        sales_revenue: 0,
        cogs: 0,
        gross_profit: 0,
        purchase_count: 0,
        purchase_spend: 0,
        net_cash_flow: 0,
      });
    }
    return bucketMap.get(period);
  };

  salesRows.forEach((s) => {
    const dt = new Date(s.sale_date).getTime();
    if (startMs && dt < startMs) return;
    if (endMs && dt > endMs) return;
    const key = formatPeriodKey(s.sale_date, granularity);
    if (!key) return;
    const b = ensureBucket(key);
    const rev = parseFloat(s.total_amount) || 0;
    const cost = parseFloat(s.total_cost) || 0;
    b.sales_count += 1;
    b.sales_revenue += rev;
    b.cogs += cost;
  });

  purchasesRows.forEach((p) => {
    if (p.status === 'cancelled') return;
    const dt = new Date(p.purchase_date).getTime();
    if (startMs && dt < startMs) return;
    if (endMs && dt > endMs) return;
    const key = formatPeriodKey(p.purchase_date, granularity);
    if (!key) return;
    const b = ensureBucket(key);
    b.purchase_count += 1;
    b.purchase_spend += parseFloat(p.total_amount) || 0;
  });

  const periods = Array.from(bucketMap.values())
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((b) => ({
      ...b,
      sales_revenue: Number(b.sales_revenue.toFixed(2)),
      cogs: Number(b.cogs.toFixed(2)),
      purchase_spend: Number(b.purchase_spend.toFixed(2)),
      gross_profit: Number((b.sales_revenue - b.cogs).toFixed(2)),
      net_cash_flow: Number((b.sales_revenue - b.purchase_spend).toFixed(2)),
    }));

  const totalRev = periods.reduce((acc, p) => acc + p.sales_revenue, 0);
  const totalCogs = periods.reduce((acc, p) => acc + p.cogs, 0);
  const totalProfit = totalRev - totalCogs;
  const totalSpend = periods.reduce((acc, p) => acc + p.purchase_spend, 0);

  return {
    has_data: periods.length > 0,
    granularity,
    periods,
    summary: {
      total_sales_revenue: Number(totalRev.toFixed(2)),
      total_cogs: Number(totalCogs.toFixed(2)),
      total_gross_profit: Number(totalProfit.toFixed(2)),
      gross_margin_pct: totalRev > 0 ? Number(((totalProfit / totalRev) * 100).toFixed(2)) : 0,
      total_purchase_spend: Number(totalSpend.toFixed(2)),
      net_cash_flow: Number((totalRev - totalSpend).toFixed(2)),
      sales_count: periods.reduce((acc, p) => acc + p.sales_count, 0),
      purchases_count: periods.reduce((acc, p) => acc + p.purchase_count, 0),
    },
  };
};

// ZERO PRE-INITIALIZED DATA: Customer & Supplier directories start completely empty.
export const useRelationshipsStore = create(
  persist(
    (set, get) => ({
      customers: [],
      suppliers: [],
      reportData: null,
      hydrated: false,
      loading: false,
      reportLoading: false,
      error: null,

      fetchCustomers: async (search = '', { silent = false } = {}) => {
        if (!silent && get().customers.length === 0) {
          set({ loading: true, error: null });
        }
        try {
          let fetchedRemotely = false;
          let remoteList = [];

          if (isSupabaseConfigured) {
            let q = supabase.from('customers').select('*').order('created_at', { ascending: false });
            if (search) {
              q = q.or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
            }
            const { data, error } = await q;
            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remoteList = data;
            }
          }

          if (!fetchedRemotely) {
            try {
              const res = await api.getCustomers(search);
              const list = res?.data || [];
              if (Array.isArray(list) && list.length > 0) {
                fetchedRemotely = true;
                remoteList = list;
              }
            } catch {
              // preserve local/showcase customers
            }
          }

          if (fetchedRemotely && !search) {
            const merged = mergeRemoteWithLocal(remoteList, get().customers, 'id');
            set({ customers: merged, hydrated: true, loading: false, error: null });
            return merged;
          } else if (fetchedRemotely && search) {
            set({ loading: false });
            return remoteList;
          }

          set({ hydrated: true, loading: false });
          return get().customers;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().customers;
        }
      },

      createCustomer: async (payload) => {
        if (isSupabaseConfigured) {
          try {
            const { data, error } = await supabase.from('customers').insert([payload]).select().single();
            if (!error && data) {
              set((state) => ({ customers: [data, ...state.customers] }));
              return data;
            }
          } catch {
            // fallback
          }
        }
        try {
          const res = await api.createCustomer(payload);
          set((state) => ({ customers: [res.data, ...state.customers] }));
          return res.data;
        } catch {
          const localCust = {
            id: 820000 + (Date.now() % 100000),
            ...payload,
            is_demo: false,
            is_local_only: true,
            created_at: new Date().toISOString(),
          };
          set((state) => ({ customers: [localCust, ...state.customers] }));
          return localCust;
        }
      },

      updateCustomer: async (id, payload) => {
        const existing = get().customers.find((c) => String(c.id) === String(id));
        if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
          try {
            const { data, error } = await supabase.from('customers').update(payload).eq('id', id).select().single();
            if (!error && data) {
              set((state) => ({ customers: state.customers.map((c) => (String(c.id) === String(id) ? data : c)) }));
              return data;
            }
          } catch {
            // fallback
          }
        }
        set((state) => ({
          customers: state.customers.map((c) => (String(c.id) === String(id) ? { ...c, ...payload } : c)),
        }));
        return { ...existing, ...payload };
      },

      deleteCustomer: async (id) => {
        const existing = get().customers.find((c) => String(c.id) === String(id));
        if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
          try {
            await supabase.from('customers').delete().eq('id', id);
          } catch {
            // ignore
          }
        }
        set((state) => ({ customers: state.customers.filter((c) => String(c.id) !== String(id)) }));
      },

      fetchCustomerHistory: async (customerId) => {
        const existing = get().customers.find((c) => String(c.id) === String(customerId));
        if (isSupabaseConfigured && Number(customerId) < 9000 && !existing?.is_local_only) {
          try {
            const { data, error } = await supabase
              .from('sales')
              .select('*, sale_items(*, products(id, name, sku))')
              .eq('customer_id', customerId)
              .order('sale_date', { ascending: false });
            if (!error && data) {
              return {
                orders: data,
                totalSpent: data.reduce((acc, r) => acc + (parseFloat(r.total_amount) || 0), 0),
              };
            }
          } catch {
            // fallback to in-memory transactions
          }
        }
        const txSales = useTransactionsStore.getState().sales.filter((s) => Number(s.customer_id) === Number(customerId));
        return {
          orders: txSales,
          totalSpent: txSales.reduce((acc, r) => acc + (parseFloat(r.total_amount) || 0), 0),
        };
      },

      fetchSuppliers: async (search = '', { silent = false } = {}) => {
        if (!silent && get().suppliers.length === 0) {
          set({ loading: true, error: null });
        }
        try {
          let fetchedRemotely = false;
          let remoteList = [];

          if (isSupabaseConfigured) {
            let q = supabase.from('suppliers').select('*').order('created_at', { ascending: false });
            if (search) {
              q = q.or(`name.ilike.%${search}%,contact_person.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
            }
            const { data, error } = await q;
            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remoteList = data;
            }
          }

          if (!fetchedRemotely) {
            try {
              const res = await api.getSuppliers(search);
              const list = res?.data || [];
              if (Array.isArray(list) && list.length > 0) {
                fetchedRemotely = true;
                remoteList = list;
              }
            } catch {
              // preserve local/showcase suppliers
            }
          }

          if (fetchedRemotely && !search) {
            const merged = mergeRemoteWithLocal(remoteList, get().suppliers, 'id');
            set({ suppliers: merged, hydrated: true, loading: false, error: null });
            return merged;
          } else if (fetchedRemotely && search) {
            set({ loading: false });
            return remoteList;
          }

          set({ hydrated: true, loading: false });
          return get().suppliers;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().suppliers;
        }
      },

      createSupplier: async (payload) => {
        if (isSupabaseConfigured) {
          try {
            const { data, error } = await supabase.from('suppliers').insert([payload]).select().single();
            if (!error && data) {
              set((state) => ({ suppliers: [data, ...state.suppliers] }));
              return data;
            }
          } catch {
            // fallback
          }
        }
        try {
          const res = await api.createSupplier(payload);
          set((state) => ({ suppliers: [res.data, ...state.suppliers] }));
          return res.data;
        } catch {
          const localSup = {
            id: 830000 + (Date.now() % 100000),
            ...payload,
            is_demo: false,
            is_local_only: true,
            created_at: new Date().toISOString(),
          };
          set((state) => ({ suppliers: [localSup, ...state.suppliers] }));
          return localSup;
        }
      },

      updateSupplier: async (id, payload) => {
        const existing = get().suppliers.find((s) => String(s.id) === String(id));
        if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
          try {
            const { data, error } = await supabase.from('suppliers').update(payload).eq('id', id).select().single();
            if (!error && data) {
              set((state) => ({ suppliers: state.suppliers.map((s) => (String(s.id) === String(id) ? data : s)) }));
              return data;
            }
          } catch {
            // fallback
          }
        }
        set((state) => ({
          suppliers: state.suppliers.map((s) => (String(s.id) === String(id) ? { ...s, ...payload } : s)),
        }));
        return { ...existing, ...payload };
      },

      deleteSupplier: async (id) => {
        const existing = get().suppliers.find((s) => String(s.id) === String(id));
        if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
          try {
            await supabase.from('suppliers').delete().eq('id', id);
          } catch {
            // ignore
          }
        }
        set((state) => ({ suppliers: state.suppliers.filter((s) => String(s.id) !== String(id)) }));
      },

      fetchSupplierHistory: async (supplierId) => {
        const existing = get().suppliers.find((s) => String(s.id) === String(supplierId));
        if (isSupabaseConfigured && Number(supplierId) < 9000 && !existing?.is_local_only) {
          try {
            const { data, error } = await supabase
              .from('purchases')
              .select('*, purchase_items(*, products(id, name, sku))')
              .eq('supplier_id', supplierId)
              .order('purchase_date', { ascending: false });
            if (!error && data) {
              return {
                orders: data,
                totalPurchased: data.reduce((acc, r) => acc + (parseFloat(r.total_amount) || 0), 0),
              };
            }
          } catch {
            // fallback to in-memory transactions
          }
        }
        const txPurchases = useTransactionsStore.getState().purchases.filter((p) => Number(p.supplier_id) === Number(supplierId));
        return {
          orders: txPurchases,
          totalPurchased: txPurchases.reduce((acc, r) => acc + (parseFloat(r.total_amount) || 0), 0),
        };
      },

      fetchPeriodicReport: async ({ granularity = 'daily', startDate = '', endDate = '' } = {}) => {
        set({ reportLoading: true, error: null });
        try {
          const txState = useTransactionsStore.getState();
          const hasLocalRecords =
            txState.sales.some((s) => (s.is_demo && Number(s.id) >= 9000) || s.is_local_only) ||
            txState.purchases.some((p) => (p.is_demo && Number(p.id) >= 9000) || p.is_local_only);

          if (hasLocalRecords) {
            const computed = computeClientPeriodicReport(
              txState.sales,
              txState.purchases,
              granularity,
              startDate,
              endDate
            );
            set({ reportData: computed, reportLoading: false });
            return computed;
          }

          try {
            const res = await api.getPeriodicReport({ granularity, startDate, endDate });
            if (res?.has_data || txState.sales.length === 0) {
              set({ reportData: res, reportLoading: false });
              return res;
            }
          } catch {
            // fallback
          }

          if (isSupabaseConfigured) {
            try {
              const [salesRes, purchRes] = await Promise.all([
                supabase.from('sales').select('id, invoice_number, sale_date, total_amount, total_cost'),
                supabase.from('purchases').select('id, purchase_number, purchase_date, total_amount, status'),
              ]);
              const computed = computeClientPeriodicReport(
                salesRes.data?.length ? salesRes.data : txState.sales,
                purchRes.data?.length ? purchRes.data : txState.purchases,
                granularity,
                startDate,
                endDate
              );
              set({ reportData: computed, reportLoading: false });
              return computed;
            } catch {
              // fallback
            }
          }

          const computedLocal = computeClientPeriodicReport(
            txState.sales,
            txState.purchases,
            granularity,
            startDate,
            endDate
          );
          set({ reportData: computedLocal, reportLoading: false });
          return computedLocal;
        } catch (err) {
          const empty = computeClientPeriodicReport([], [], granularity, startDate, endDate);
          set({ reportData: empty, reportLoading: false, error: err.message });
          return empty;
        }
      },
    }),
    {
      name: 'shop-relationships-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        customers: state.customers,
        suppliers: state.suppliers,
        reportData: state.reportData,
        hydrated: state.hydrated,
      }),
    }
  )
);

export default useRelationshipsStore;
