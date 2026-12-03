import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import { mergeRemoteWithLocal, computeStockStatus } from '../lib/storeSync';
import useInventoryStore from './inventoryStore';
import useCatalogueStore from './catalogueStore';
import useRelationshipsStore from './relationshipsStore';

// ZERO PRE-INITIALIZED DATA: Sales and purchases start completely empty.
export const useTransactionsStore = create(
  persist(
    (set, get) => ({
      sales: [],
      purchases: [],
      hydrated: false,
      loading: false,
      submitting: false,
      error: null,
      lastAlerts: [],

      fetchSales: async (params = {}, { silent = false } = {}) => {
        if (!silent && get().sales.length === 0) {
          set({ loading: true, error: null });
        }
        try {
          let fetchedRemotely = false;
          let remoteSales = [];

          if (isSupabaseConfigured) {
            let query = supabase
              .from('sales')
              .select('*, customers(id, name, email, phone, address, city, tax_id), sale_items(*, products(id, name, sku))')
              .order('sale_date', { ascending: false })
              .limit(1000);

            if (params.search) {
              query = query.ilike('invoice_number', `%${params.search}%`);
            }
            if (params.customerId) {
              query = query.eq('customer_id', Number(params.customerId));
            }

            const { data, error } = await query;
            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remoteSales = data;
            }
          }

          if (!fetchedRemotely) {
            try {
              const res = await api.getSales(params);
              const list = res?.data || [];
              if (Array.isArray(list) && list.length > 0) {
                fetchedRemotely = true;
                remoteSales = list;
              }
            } catch {
              // preserve local/showcase sales
            }
          }

          if (fetchedRemotely) {
            const merged = mergeRemoteWithLocal(remoteSales, get().sales, 'id');
            set({ sales: merged, hydrated: true, loading: false, error: null });
            return merged;
          }

          set({ hydrated: true, loading: false });
          return get().sales;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().sales;
        }
      },

      fetchPurchases: async (params = {}, { silent = false } = {}) => {
        if (!silent && get().purchases.length === 0) {
          set({ loading: true, error: null });
        }
        try {
          let fetchedRemotely = false;
          let remotePurchases = [];

          if (isSupabaseConfigured) {
            let query = supabase
              .from('purchases')
              .select('*, suppliers(id, name, contact_person, email, phone, address, city, tax_id), purchase_items(*, products(id, name, sku))')
              .order('purchase_date', { ascending: false });

            if (params.search) {
              query = query.ilike('purchase_number', `%${params.search}%`);
            }
            if (params.supplierId) {
              query = query.eq('supplier_id', Number(params.supplierId));
            }

            const { data, error } = await query;
            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remotePurchases = data;
            }
          }

          if (!fetchedRemotely) {
            try {
              const res = await api.getPurchases(params);
              const list = res?.data || [];
              if (Array.isArray(list) && list.length > 0) {
                fetchedRemotely = true;
                remotePurchases = list;
              }
            } catch {
              // preserve local/showcase purchases
            }
          }

          if (fetchedRemotely) {
            const merged = mergeRemoteWithLocal(remotePurchases, get().purchases, 'id');
            set({ purchases: merged, hydrated: true, loading: false, error: null });
            return merged;
          }

          set({ hydrated: true, loading: false });
          return get().purchases;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().purchases;
        }
      },

      recordSale: async ({
        customerId = null,
        items = [],
        taxRate = 0,
        discountAmount = 0,
        paymentMethod = 'cash',
        paymentStatus = 'paid',
        notes = '',
        performedBy = null,
      }) => {
        if (!items.length) {
          throw new Error('Cannot record sale with an empty cart.');
        }

        set({ submitting: true, error: null });
        try {
          const rpcItems = items.map((item) => ({
            product_id: Number(item.productId || item.product_id),
            quantity: Number(item.quantity),
            unit_price: Number(item.unitPrice ?? item.unit_price),
          }));

          const catProducts = useCatalogueStore.getState().products;
          const usesLocalProduct = rpcItems.some((it) => {
            const p = catProducts.find((prod) => Number(prod.id) === it.product_id);
            return it.product_id >= 9000 || Boolean(p?.is_local_only);
          });

          let createdSale = null;
          let triggeredAlerts = [];
          let handledRemotely = false;

          if (isSupabaseConfigured && !usesLocalProduct) {
            try {
              const { data: rpcData, error: rpcError } = await supabase.rpc('record_sale_transaction', {
                p_customer_id: customerId ? Number(customerId) : null,
                p_items: rpcItems,
                p_tax_rate: Number(taxRate) || 0,
                p_discount_amount: Number(discountAmount) || 0,
                p_payment_method: paymentMethod,
                p_payment_status: paymentStatus,
                p_notes: notes || null,
                p_performed_by: performedBy || null,
              });

              if (rpcError) throw new Error(rpcError.message);

              handledRemotely = true;
              triggeredAlerts = rpcData?.alerts || [];
              if (rpcData?.sale_id) {
                const { data: detail } = await supabase
                  .from('sales')
                  .select('*, customers(id, name, email, phone, address, city, tax_id), sale_items(*, products(id, name, sku))')
                  .eq('id', rpcData.sale_id)
                  .single();
                createdSale = detail || rpcData;
              }
            } catch (supaErr) {
              if (/Insufficient stock/i.test(supaErr.message)) throw supaErr;
              console.warn('Supabase record_sale fallback:', supaErr.message);
            }
          }

          if (!handledRemotely && !usesLocalProduct) {
            try {
              const res = await api.createSale({
                customer_id: customerId ? Number(customerId) : null,
                items: rpcItems,
                tax_rate: Number(taxRate) || 0,
                discount_amount: Number(discountAmount) || 0,
                payment_method: paymentMethod,
                payment_status: paymentStatus,
                notes,
              });
              createdSale = res.data;
              triggeredAlerts = res.alerts || [];
              handledRemotely = true;
            } catch (apiErr) {
              if (/Insufficient stock/i.test(apiErr.message)) throw apiErr;
            }
          }

          if (!handledRemotely) {
            // Local / Showcase POS checkout with exact stock validation & deduction
            for (const it of rpcItems) {
              const prod = catProducts.find((p) => Number(p.id) === it.product_id);
              if (!prod || Number(prod.stock) < it.quantity) {
                throw new Error(
                  `Insufficient stock for '${prod?.name || it.product_id}': available ${prod?.stock || 0}, requested ${it.quantity}.`
                );
              }
            }

            const subtotal = rpcItems.reduce((sum, it) => sum + it.quantity * it.unit_price, 0);
            const totalCost = rpcItems.reduce((sum, it) => {
              const prod = catProducts.find((p) => Number(p.id) === it.product_id);
              return sum + it.quantity * (prod?.costPrice || 0);
            }, 0);
            const taxAmt = Math.max(0, subtotal - Number(discountAmount)) * (Number(taxRate) / 100);
            const totalAmt = Math.max(0, subtotal - Number(discountAmount) + taxAmt);

            const nextProducts = catProducts.map((p) => {
              const soldLine = rpcItems.find((it) => it.product_id === Number(p.id));
              if (!soldLine) return p;
              const nextStock = Math.max(0, (Number(p.stock) || 0) - soldLine.quantity);
              const th = Number(p.threshold) || 10;
              if (nextStock <= th) {
                triggeredAlerts.push({
                  product_id: p.id,
                  product_name: p.name,
                  sku: p.sku,
                  quantity: nextStock,
                  low_stock_threshold: th,
                  severity: nextStock === 0 ? 'critical' : 'warning',
                });
              }
              return {
                ...p,
                stock: nextStock,
                status: computeStockStatus(nextStock, th),
              };
            });

            useCatalogueStore.setState({ products: nextProducts });
            for (const it of rpcItems) {
              const updatedProd = nextProducts.find((p) => Number(p.id) === it.product_id);
              if (updatedProd) {
                useInventoryStore.getState().updateStock(it.product_id, updatedProd.stock, 'POS Sale Deduction');
              }
            }

            const custObj = customerId
              ? useRelationshipsStore.getState().customers.find((c) => Number(c.id) === Number(customerId)) || null
              : null;

            const isDemoTx = rpcItems.every((it) => {
              const p = catProducts.find((prod) => Number(prod.id) === it.product_id);
              return Boolean(p?.is_demo);
            });

            const nowIso = new Date().toISOString();
            const newId = Date.now();
            createdSale = {
              id: newId,
              invoice_number: `INV-${String(newId).slice(-5)}`,
              customer_id: customerId ? Number(customerId) : null,
              customers: custObj,
              sale_date: nowIso,
              subtotal: Number(subtotal.toFixed(2)),
              tax_rate: Number(taxRate) || 0,
              tax_amount: Number(taxAmt.toFixed(2)),
              discount_amount: Number(discountAmount) || 0,
              total_amount: Number(totalAmt.toFixed(2)),
              total_cost: Number(totalCost.toFixed(2)),
              payment_method: paymentMethod,
              payment_status: paymentStatus,
              notes,
              is_demo: isDemoTx,
              is_local_only: !isDemoTx,
              sale_items: rpcItems.map((it, idx) => {
                const p = nextProducts.find((prod) => Number(prod.id) === it.product_id);
                return {
                  id: newId + idx,
                  product_id: it.product_id,
                  quantity: it.quantity,
                  unit_price: it.unit_price,
                  unit_cost: p?.costPrice || 0,
                  total_price: Number((it.quantity * it.unit_price).toFixed(2)),
                  products: { id: p.id, name: p.name, sku: p.sku },
                };
              }),
            };
          }

          if (createdSale) {
            set((state) => ({
              sales: [createdSale, ...state.sales],
              lastAlerts: triggeredAlerts,
              hydrated: true,
              submitting: false,
            }));
          } else {
            await get().fetchSales({}, { silent: true });
            set({ lastAlerts: triggeredAlerts, submitting: false });
          }

          if (handledRemotely) {
            await Promise.all([
              useInventoryStore.getState().fetchInventory({ silent: true }),
              useCatalogueStore.getState().fetchProducts({ silent: true }),
            ]);
          }

          return { sale: createdSale, alerts: triggeredAlerts };
        } catch (err) {
          set({ submitting: false, error: err.message });
          throw err;
        }
      },

      recordPurchase: async ({
        supplierId = null,
        items = [],
        taxRate = 0,
        discountAmount = 0,
        paymentMethod = 'bank_transfer',
        notes = '',
        performedBy = null,
      }) => {
        if (!items.length) {
          throw new Error('At least one product item is required for a purchase order.');
        }

        set({ submitting: true, error: null });
        try {
          const rpcItems = items.map((item) => ({
            product_id: Number(item.productId || item.product_id),
            quantity: Number(item.quantity),
            unit_cost: Number(item.unitCost ?? item.unit_cost ?? 0),
          }));

          const catProducts = useCatalogueStore.getState().products;
          const usesLocalProduct = rpcItems.some((it) => {
            const p = catProducts.find((prod) => Number(prod.id) === it.product_id);
            return it.product_id >= 9000 || Boolean(p?.is_local_only);
          });

          let createdPurchase = null;
          let handledRemotely = false;

          if (isSupabaseConfigured && !usesLocalProduct) {
            try {
              const { data: rpcData, error: rpcError } = await supabase.rpc('record_purchase_transaction', {
                p_supplier_id: supplierId ? Number(supplierId) : null,
                p_items: rpcItems,
                p_tax_rate: Number(taxRate) || 0,
                p_discount_amount: Number(discountAmount) || 0,
                p_payment_method: paymentMethod,
                p_notes: notes || null,
                p_performed_by: performedBy || null,
              });

              if (rpcError) throw new Error(rpcError.message);

              handledRemotely = true;
              if (rpcData?.purchase_id) {
                const { data: detail } = await supabase
                  .from('purchases')
                  .select('*, suppliers(id, name, contact_person, email, phone, address, city, tax_id), purchase_items(*, products(id, name, sku))')
                  .eq('id', rpcData.purchase_id)
                  .single();
                createdPurchase = detail || rpcData;
              }
            } catch (supaErr) {
              console.warn('Supabase record_purchase fallback:', supaErr.message);
            }
          }

          if (!handledRemotely && !usesLocalProduct) {
            try {
              const res = await api.createPurchase({
                supplier_id: supplierId ? Number(supplierId) : null,
                items: rpcItems,
                tax_rate: Number(taxRate) || 0,
                discount_amount: Number(discountAmount) || 0,
                payment_method: paymentMethod,
                notes,
              });
              createdPurchase = res.data;
              handledRemotely = true;
            } catch {
              // continue to local persistent fallback
            }
          }

          if (!handledRemotely) {
            const subtotal = rpcItems.reduce((sum, it) => sum + it.quantity * it.unit_cost, 0);
            const taxAmt = Math.max(0, subtotal - Number(discountAmount)) * (Number(taxRate) / 100);
            const totalAmt = Math.max(0, subtotal - Number(discountAmount) + taxAmt);

            const nextProducts = catProducts.map((p) => {
              const poLine = rpcItems.find((it) => it.product_id === Number(p.id));
              if (!poLine) return p;
              const nextStock = (Number(p.stock) || 0) + poLine.quantity;
              return {
                ...p,
                stock: nextStock,
                costPrice: poLine.unit_cost > 0 ? poLine.unit_cost : p.costPrice,
                status: computeStockStatus(nextStock, p.threshold),
              };
            });

            useCatalogueStore.setState({ products: nextProducts });
            for (const it of rpcItems) {
              const updatedProd = nextProducts.find((p) => Number(p.id) === it.product_id);
              if (updatedProd) {
                useInventoryStore.getState().updateStock(it.product_id, updatedProd.stock, 'Supplier Purchase Restock');
              }
            }

            const supObj = supplierId
              ? useRelationshipsStore.getState().suppliers.find((s) => Number(s.id) === Number(supplierId)) || null
              : null;

            const isDemoTx = rpcItems.every((it) => {
              const p = catProducts.find((prod) => Number(prod.id) === it.product_id);
              return Boolean(p?.is_demo);
            });

            const newId = Date.now();
            createdPurchase = {
              id: newId,
              purchase_number: `PO-${String(newId).slice(-5)}`,
              supplier_id: supplierId ? Number(supplierId) : null,
              suppliers: supObj,
              purchase_date: new Date().toISOString(),
              subtotal: Number(subtotal.toFixed(2)),
              tax_rate: Number(taxRate) || 0,
              tax_amount: Number(taxAmt.toFixed(2)),
              discount_amount: Number(discountAmount) || 0,
              total_amount: Number(totalAmt.toFixed(2)),
              payment_method: paymentMethod,
              status: 'received',
              notes,
              is_demo: isDemoTx,
              is_local_only: !isDemoTx,
              purchase_items: rpcItems.map((it, idx) => {
                const p = nextProducts.find((prod) => Number(prod.id) === it.product_id);
                return {
                  id: newId + idx,
                  product_id: it.product_id,
                  quantity: it.quantity,
                  unit_cost: it.unit_cost,
                  total_cost: Number((it.quantity * it.unit_cost).toFixed(2)),
                  products: { id: p.id, name: p.name, sku: p.sku },
                };
              }),
            };
          }

          if (createdPurchase) {
            set((state) => ({
              purchases: [createdPurchase, ...state.purchases],
              hydrated: true,
              submitting: false,
            }));
          } else {
            await get().fetchPurchases({}, { silent: true });
            set({ submitting: false });
          }

          if (handledRemotely) {
            await Promise.all([
              useInventoryStore.getState().fetchInventory({ silent: true }),
              useCatalogueStore.getState().fetchProducts({ silent: true }),
            ]);
          }

          return createdPurchase;
        } catch (err) {
          set({ submitting: false, error: err.message });
          throw err;
        }
      },
    }),
    {
      name: 'shop-transactions-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sales: state.sales,
        purchases: state.purchases,
        lastAlerts: state.lastAlerts,
        hydrated: state.hydrated,
      }),
    }
  )
);

export default useTransactionsStore;
