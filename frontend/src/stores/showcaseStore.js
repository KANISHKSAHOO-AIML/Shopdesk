import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import api from '../lib/api';
import { createOptInLocalShowcasePayload } from '../lib/showcaseDataset';
import { DEMO_SKUS, inferIsDemoRecord } from '../lib/storeSync';
import useCatalogueStore from './catalogueStore';
import useInventoryStore from './inventoryStore';
import useRelationshipsStore from './relationshipsStore';
import useTransactionsStore from './transactionsStore';
import useAnalyticsStore from './analyticsStore';

export const useShowcaseStore = create(
  persist(
    (set, get) => ({
      showcaseActive: false,
      showcaseSource: null, // 'supabase' | 'local' | null
      busy: false,

      checkShowcaseStatus: async () => {
        const prodHasDemo = useCatalogueStore.getState().products.some((p) => inferIsDemoRecord(p));
        const invHasDemo = useInventoryStore.getState().inventory.some((i) => inferIsDemoRecord(i));
        if (prodHasDemo || invHasDemo) {
          set({
            showcaseActive: true,
            showcaseSource: get().showcaseSource || 'local',
          });
          return true;
        }

        try {
          const res = await api.getShowcaseStatus();
          if (res?.success && res?.is_active) {
            set({ showcaseActive: true, showcaseSource: 'supabase' });
            return true;
          }
          if (res?.success && !res?.is_active) {
            set({ showcaseActive: false, showcaseSource: null });
            return false;
          }
        } catch {
          // Flask offline fallback: query by known showcase SKUs directly without missing is_demo errors
          if (isSupabaseConfigured) {
            try {
              const { count, error } = await supabase
                .from('products')
                .select('id', { count: 'exact', head: true })
                .in('sku', DEMO_SKUS);
              if (!error && (count || 0) > 0) {
                set({ showcaseActive: true, showcaseSource: 'supabase' });
                return true;
              }
            } catch {
              // ignore
            }
          }
        }
        return get().showcaseActive;
      },

      loadShowcaseData: async () => {
        set({ busy: true });
        try {
          let seededInSupabase = false;

          // Call Flask backend first (executes Supabase RPC or direct schema-safe seeding cleanly)
          try {
            const apiRes = await api.seedShowcase();
            if (apiRes?.success) {
              seededInSupabase = true;
            }
          } catch {
            // Fall through to client-side opt-in persistent showcase payload
          }

          if (seededInSupabase) {
            await Promise.all([
              useCatalogueStore.getState().fetchCategories(),
              useCatalogueStore.getState().fetchProducts(),
              useInventoryStore.getState().fetchInventory(),
              useRelationshipsStore.getState().fetchCustomers(),
              useRelationshipsStore.getState().fetchSuppliers(),
              useTransactionsStore.getState().fetchSales(),
              useTransactionsStore.getState().fetchPurchases(),
            ]);
            await Promise.all([
              useRelationshipsStore.getState().fetchPeriodicReport({ granularity: 'daily' }),
              useAnalyticsStore.getState().fetchInsights(),
            ]);
            set({ showcaseActive: true, showcaseSource: 'supabase', busy: false });
            return { success: true, source: 'supabase' };
          }

          // Opt-in local showcase fallback (persists across tabs & page reloads via zustand persist)
          const demo = createOptInLocalShowcasePayload();

          useCatalogueStore.setState((state) => {
            const keptRealProducts = state.products.filter((p) => !inferIsDemoRecord(p));
            const nextProducts = [...demo.products, ...keptRealProducts];
            return {
              categories: [
                ...demo.categories,
                ...state.categories.filter(
                  (c) => !inferIsDemoRecord(c) && !demo.categories.some((d) => d.name === c.name)
                ),
              ],
              products: nextProducts,
              pagination: { ...state.pagination, totalItems: nextProducts.length },
              hydrated: true,
              loading: false,
            };
          });

          useInventoryStore.getState().injectLocalRecords(demo.inventory);

          useRelationshipsStore.setState((state) => ({
            customers: [...demo.customers, ...state.customers.filter((c) => !inferIsDemoRecord(c))],
            suppliers: [...demo.suppliers, ...state.suppliers.filter((s) => !inferIsDemoRecord(s))],
            hydrated: true,
            loading: false,
          }));

          useTransactionsStore.setState((state) => ({
            sales: [...demo.sales, ...state.sales.filter((s) => !inferIsDemoRecord(s))],
            purchases: [...demo.purchases, ...state.purchases.filter((p) => !inferIsDemoRecord(p))],
            hydrated: true,
            loading: false,
          }));

          await Promise.all([
            useRelationshipsStore.getState().fetchPeriodicReport({ granularity: 'daily' }),
            useAnalyticsStore.getState().fetchInsights(),
          ]);

          set({ showcaseActive: true, showcaseSource: 'local', busy: false });
          return { success: true, source: 'local' };
        } catch (err) {
          set({ busy: false });
          throw err;
        }
      },

      clearShowcaseData: async () => {
        set({ busy: true });
        try {
          let clearedInSupabase = false;

          try {
            const apiRes = await api.clearShowcase();
            if (apiRes?.success) clearedInSupabase = true;
          } catch {
            // continue with local clear
          }

          // Clean local store demo records immediately (preserving non-demo real user records!)
          useCatalogueStore.setState((state) => {
            const keptProducts = state.products.filter((p) => !inferIsDemoRecord(p));
            const keptCategories = state.categories.filter(
              (c) =>
                (!inferIsDemoRecord(c) && !['Groceries & Staples', 'Beverages & Dairy', 'Snacks & Packaged Foods', 'Household & Daily Essentials'].includes(c.name)) ||
                keptProducts.some((p) => p.categoryId === c.id || p.category === c.name)
            );
            return {
              products: keptProducts,
              categories: keptCategories,
              pagination: { ...state.pagination, currentPage: 1, totalItems: keptProducts.length },
            };
          });

          useInventoryStore.getState().clearDemoRecords();

          useRelationshipsStore.setState((state) => ({
            customers: state.customers.filter((c) => !inferIsDemoRecord(c)),
            suppliers: state.suppliers.filter((s) => !inferIsDemoRecord(s)),
            reportData: null,
          }));

          useTransactionsStore.setState((state) => ({
            sales: state.sales.filter((s) => !inferIsDemoRecord(s)),
            purchases: state.purchases.filter((p) => !inferIsDemoRecord(p)),
            lastAlerts: [],
          }));

          useAnalyticsStore.setState({ insights: null });

          if (clearedInSupabase) {
            await Promise.all([
              useCatalogueStore.getState().fetchCategories(),
              useCatalogueStore.getState().fetchProducts(),
              useInventoryStore.getState().fetchInventory(),
              useRelationshipsStore.getState().fetchCustomers(),
              useRelationshipsStore.getState().fetchSuppliers(),
              useTransactionsStore.getState().fetchSales(),
              useTransactionsStore.getState().fetchPurchases(),
            ]);
          }

          await Promise.all([
            useRelationshipsStore.getState().fetchPeriodicReport({ granularity: 'daily' }),
            useAnalyticsStore.getState().fetchInsights(),
          ]);

          set({ showcaseActive: false, showcaseSource: null, busy: false });
          return { success: true };
        } catch (err) {
          set({ busy: false });
          throw err;
        }
      },
    }),
    {
      name: 'shop-showcase-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        showcaseActive: state.showcaseActive,
        showcaseSource: state.showcaseSource,
      }),
    }
  )
);

export default useShowcaseStore;
