import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import {
  normalizeInventoryItem,
  productToInventoryItem,
  mergeRemoteWithLocal,
  computeStockStatus,
  inferIsDemoRecord,
  getCatalogueProductsSnapshot,
  notifyCatalogueStockChange,
} from '../lib/storeSync';

const calculateStats = (items) => {
  const safeList = (items || []).filter(Boolean);
  const totalUnits = safeList.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0);
  const totalValue = safeList.reduce(
    (acc, item) => acc + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const lowStockCount = safeList.filter(
    (item) => (Number(item.quantity) || 0) > 0 && (Number(item.quantity) || 0) <= (Number(item.threshold) || 10)
  ).length;
  const outOfStockCount = safeList.filter((item) => (Number(item.quantity) || 0) === 0).length;
  const totalSKUs = safeList.length;

  return {
    totalUnits,
    totalValue,
    lowStockCount,
    outOfStockCount,
    totalSKUs,
  };
};

const calculateAlerts = (items) => {
  return (items || [])
    .filter((item) => item && (Number(item.quantity) || 0) <= (Number(item.threshold) || 10))
    .map((item) => {
      const qty = Number(item.quantity) || 0;
      const th = Number(item.threshold) || 10;
      return {
        id: `alert-${item.productId ?? item.id}`,
        inventoryId: item.id,
        productId: item.productId,
        name: item.name || 'Unnamed Item',
        sku: item.sku || 'SKU',
        quantity: qty,
        threshold: th,
        severity: qty === 0 ? 'critical' : 'warning',
        message:
          qty === 0
            ? `OUT OF STOCK: ${item.name || 'Item'} has 0 units remaining!`
            : `LOW STOCK: ${item.name || 'Item'} (${qty} left) is below threshold (${th}).`,
        timestamp: new Date().toISOString(),
      };
    });
};

// ZERO PRE-INITIALIZED DATA: Inventory starts completely empty until products or opt-in showcase are loaded
export const useInventoryStore = create(
  persist(
    (set, get) => ({
      inventory: [],
      alerts: [],
      stats: calculateStats([]),
      hydrated: false,
      loading: false,
      error: null,
      realtimeChannel: null,

      injectLocalRecords: (records) => {
        const normalized = (records || []).map(normalizeInventoryItem).filter(Boolean);
        set((state) => {
          const keptReal = state.inventory.filter((i) => !i.is_demo);
          const nextList = [...normalized, ...keptReal];
          return {
            inventory: nextList,
            alerts: calculateAlerts(nextList),
            stats: calculateStats(nextList),
            hydrated: true,
            loading: false,
            error: null,
          };
        });
      },

      clearDemoRecords: () => {
        set((state) => {
          const kept = state.inventory.filter((i) => !inferIsDemoRecord(i));
          return {
            inventory: kept,
            alerts: calculateAlerts(kept),
            stats: calculateStats(kept),
          };
        });
      },

      syncProductToInventory: (product) => {
        const mapped = productToInventoryItem(product);
        if (!mapped) return;
        set((state) => {
          const idx = state.inventory.findIndex(
            (i) => String(i.productId) === String(mapped.productId) || String(i.id) === String(mapped.id)
          );
          const nextList =
            idx >= 0
              ? state.inventory.map((it, i) => (i === idx ? { ...it, ...mapped } : it))
              : [mapped, ...state.inventory];
          return {
            inventory: nextList,
            alerts: calculateAlerts(nextList),
            stats: calculateStats(nextList),
            hydrated: true,
          };
        });
      },

      removeProductFromInventory: (productId) => {
        set((state) => {
          const nextList = state.inventory.filter(
            (i) => String(i.productId) !== String(productId) && String(i.id) !== String(productId)
          );
          return {
            inventory: nextList,
            alerts: calculateAlerts(nextList),
            stats: calculateStats(nextList),
          };
        });
      },

      syncFromProducts: (productsList = []) => {
        if (!Array.isArray(productsList) || productsList.length === 0) return;
        set((state) => {
          const currentByPid = new Map(state.inventory.map((i) => [String(i.productId), i]));
          let changed = false;

          productsList.forEach((p) => {
            const pid = String(p.id);
            const existing = currentByPid.get(pid);
            if (!existing) {
              const inv = productToInventoryItem(p);
              if (inv) {
                currentByPid.set(pid, inv);
                changed = true;
              }
            }
          });

          if (!changed) return {};
          const nextList = Array.from(currentByPid.values());
          return {
            inventory: nextList,
            alerts: calculateAlerts(nextList),
            stats: calculateStats(nextList),
            hydrated: true,
          };
        });
      },

      fetchInventory: async ({ silent = false } = {}) => {
        if (!silent && get().inventory.length === 0) {
          set({ loading: true, error: null });
        }

        try {
          let fetchedRemotely = false;
          let normalizedRemote = [];

          if (isSupabaseConfigured) {
            // Query products joined with categories & inventory so even products lacking an inventory row still render!
            const { data: prodRows, error: prodErr } = await supabase
              .from('products')
              .select('*, categories(*), inventory(*)')
              .order('created_at', { ascending: false });

            if (!prodErr && Array.isArray(prodRows)) {
              fetchedRemotely = true;
              normalizedRemote = prodRows
                .map((p) => {
                  const invObj = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
                  return normalizeInventoryItem({
                    id: invObj?.id ?? p.id,
                    productId: p.id,
                    name: p.name,
                    sku: p.sku,
                    category: p.categories?.name || 'General',
                    categoryColor: p.categories?.color || '#00d4ff',
                    quantity: invObj?.quantity ?? 0,
                    threshold: invObj?.low_stock_threshold ?? 10,
                    unitPrice: p.price,
                    costPrice: p.cost_price,
                    warehouse: invObj?.warehouse_location || 'Main Shelf',
                    is_demo: Boolean(p.is_demo || invObj?.is_demo),
                    lastRestocked: invObj?.last_restocked_at || invObj?.updated_at || p.created_at,
                  });
                })
                .filter(Boolean);
            } else {
              // Fallback direct inventory table query if products join had RLS/schema difference
              const { data: invRows, error: invErr } = await supabase
                .from('inventory')
                .select('*, products(*, categories(*))');

              if (!invErr && Array.isArray(invRows)) {
                fetchedRemotely = true;
                normalizedRemote = invRows.map(normalizeInventoryItem).filter(Boolean);
              }
            }
          }

          if (!fetchedRemotely) {
            try {
              const apiRes = await api.getInventory({ per_page: 100 });
              const rawList = Array.isArray(apiRes) ? apiRes : apiRes?.data || [];
              if (Array.isArray(rawList) && rawList.length > 0) {
                fetchedRemotely = true;
                normalizedRemote = rawList.map(normalizeInventoryItem).filter(Boolean);
              }
            } catch {
              // Ignore API offline error — keep existing local/showcase state cleanly
            }
          }

          if (fetchedRemotely) {
            const merged = mergeRemoteWithLocal(normalizedRemote, get().inventory, 'productId');
            set({
              inventory: merged,
              alerts: calculateAlerts(merged),
              stats: calculateStats(merged),
              hydrated: true,
              loading: false,
              error: null,
            });
            return merged;
          }

          // Neither Supabase nor non-empty Flask API returned rows: preserve hydrated client state!
          const catProducts = getCatalogueProductsSnapshot();
          const currentInv = get().inventory;
          if (currentInv.length === 0 && catProducts.length > 0) {
            const derived = catProducts.map(productToInventoryItem).filter(Boolean);
            set({
              inventory: derived,
              alerts: calculateAlerts(derived),
              stats: calculateStats(derived),
              hydrated: true,
              loading: false,
            });
            return derived;
          }

          set({
            alerts: calculateAlerts(currentInv),
            stats: calculateStats(currentInv),
            hydrated: true,
            loading: false,
          });
          return currentInv;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().inventory;
        }
      },

      updateStock: async (productId, newQuantity, reason = 'Operator Adjustment') => {
        const { inventory } = get();
        const item = inventory.find(
          (i) => String(i.productId) === String(productId) || String(i.id) === String(productId)
        );
        if (!item) return;

        const previousQty = Number(item.quantity) || 0;
        const clampedQty = Math.max(0, Number(newQuantity) || 0);
        const qtyChange = clampedQty - previousQty;
        const updatedStatus = computeStockStatus(clampedQty, item.threshold);
        const nowIso = new Date().toISOString();

        const updatedInventory = inventory.map((inv) => {
          if (String(inv.productId) === String(productId) || String(inv.id) === String(productId)) {
            return {
              ...inv,
              quantity: clampedQty,
              status: updatedStatus,
              lastRestocked: qtyChange > 0 ? nowIso : inv.lastRestocked,
            };
          }
          return inv;
        });

        set({
          inventory: updatedInventory,
          alerts: calculateAlerts(updatedInventory),
          stats: calculateStats(updatedInventory),
        });

        // Cross-sync stock immediately to Catalogue store so all tabs stay consistent
        notifyCatalogueStockChange(item.productId, clampedQty, updatedStatus);

        try {
          if (isSupabaseConfigured && Number(item.productId) < 9000 && !item.is_local_only) {
            await supabase
              .from('inventory')
              .update({
                quantity: clampedQty,
                last_restocked_at: qtyChange > 0 ? nowIso : undefined,
              })
              .eq('product_id', item.productId);

            await supabase.from('inventory_transactions').insert([
              {
                product_id: item.productId,
                transaction_type: qtyChange >= 0 ? 'in' : 'out',
                quantity_change: qtyChange,
                previous_quantity: previousQty,
                new_quantity: clampedQty,
                reason,
              },
            ]);
          }
        } catch (err) {
          console.error('Failed to sync stock update to Supabase:', err);
        }
      },

      subscribeRealtime: () => {
        if (!isSupabaseConfigured) return () => {};
        if (get().realtimeChannel) return () => {};

        try {
          const channel = supabase
            .channel('inventory-live-channel')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, () => {
              get().fetchInventory({ silent: true });
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
              get().fetchInventory({ silent: true });
            })
            .subscribe();

          set({ realtimeChannel: channel });

          return () => {
            supabase.removeChannel(channel);
            set({ realtimeChannel: null });
          };
        } catch (err) {
          console.warn('Realtime subscription skipped:', err);
          return () => {};
        }
      },
    }),
    {
      name: 'shop-inventory-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        inventory: state.inventory,
        hydrated: state.hydrated,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const normalized = (state.inventory || []).map(normalizeInventoryItem).filter(Boolean);
        state.inventory = normalized;
        state.alerts = calculateAlerts(normalized);
        state.stats = calculateStats(normalized);
      },
    }
  )
);

export default useInventoryStore;
