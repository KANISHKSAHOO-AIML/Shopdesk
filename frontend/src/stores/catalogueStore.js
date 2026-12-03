import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import {
  mergeRemoteWithLocal,
  computeStockStatus,
  inferIsDemoRecord,
  registerCatalogueBridge,
} from '../lib/storeSync';
import useInventoryStore from './inventoryStore';

// ZERO PRE-INITIALIZED DATA: All product and category records start completely empty.
export const useCatalogueStore = create(
  persist(
    (set, get) => ({
      products: [],
      categories: [],
      hydrated: false,
      loading: false,
      error: null,
      realtimeChannel: null,
      filters: {
        search: '',
        category: 'all',
        sortBy: 'name-asc', // 'name-asc', 'name-desc', 'price-asc', 'price-desc', 'stock-asc', 'stock-desc'
      },
      pagination: {
        currentPage: 1,
        itemsPerPage: 12,
        totalItems: 0,
      },

      fetchProducts: async ({ silent = false } = {}) => {
        if (!silent && get().products.length === 0) {
          set({ loading: true, error: null });
        }

        try {
          let fetchedRemotely = false;
          let remoteProducts = [];

          if (isSupabaseConfigured) {
            const { data, error } = await supabase
              .from('products')
              .select('*, categories(*), inventory(*)')
              .order('created_at', { ascending: false });

            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remoteProducts = data.map((p) => {
                const invObj = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
                const stockQty = Number(invObj?.quantity ?? 0) || 0;
                const thresholdQty = Number(invObj?.low_stock_threshold ?? 10) || 10;
                const status = !p.is_active ? 'inactive' : computeStockStatus(stockQty, thresholdQty);

                return {
                  id: p.id,
                  name: p.name,
                  sku: p.sku,
                  description: p.description || '',
                  price: parseFloat(p.price) || 0,
                  costPrice: parseFloat(p.cost_price) || 0,
                  category: p.categories?.name || 'Uncategorized',
                  categoryId: p.category_id,
                  color: p.categories?.color || '#00d4ff',
                  stock: stockQty,
                  threshold: thresholdQty,
                  warehouse: invObj?.warehouse_location || 'Main Shelf',
                  imageUrl: p.image_url || '',
                  is_demo: inferIsDemoRecord(p),
                  status,
                  createdAt: p.created_at,
                };
              });
            }
          }

          if (!fetchedRemotely) {
            try {
              const data = await api.getProducts();
              const productList = Array.isArray(data) ? data : data?.data || [];
              if (Array.isArray(productList) && productList.length > 0) {
                fetchedRemotely = true;
                remoteProducts = productList.map((p) => ({
                  ...p,
                  stock: Number(p.stock ?? p.quantity ?? 0) || 0,
                  threshold: Number(p.threshold ?? p.low_stock_threshold ?? 10) || 10,
                  category: p.category || p.category_name || 'General',
                  color: p.color || p.category_color || '#00d4ff',
                }));
              }
            } catch (e) {
              console.warn('API getProducts unavailable:', e.message);
            }
          }

          if (fetchedRemotely) {
            const merged = mergeRemoteWithLocal(remoteProducts, get().products, 'id');
            set({
              products: merged,
              pagination: { ...get().pagination, totalItems: merged.length },
              hydrated: true,
              loading: false,
              error: null,
            });
            useInventoryStore.getState().syncFromProducts(merged);
            return merged;
          }

          // Preserve hydrated local/showcase state without blanking!
          const current = get().products;
          set({
            pagination: { ...get().pagination, totalItems: current.length },
            hydrated: true,
            loading: false,
          });
          if (current.length > 0) {
            useInventoryStore.getState().syncFromProducts(current);
          }
          return current;
        } catch (err) {
          set({ error: err.message, loading: false });
          return get().products;
        }
      },

      fetchCategories: async () => {
        try {
          let fetchedRemotely = false;
          let remoteCats = [];

          if (isSupabaseConfigured) {
            const { data, error } = await supabase.from('categories').select('*').order('name');
            if (!error && Array.isArray(data)) {
              fetchedRemotely = true;
              remoteCats = data;
            }
          }

          if (!fetchedRemotely) {
            try {
              const data = await api.getCategories();
              const cats = Array.isArray(data) ? data : data?.data || [];
              if (Array.isArray(cats) && cats.length > 0) {
                fetchedRemotely = true;
                remoteCats = cats;
              }
            } catch {
              // ignore
            }
          }

          if (fetchedRemotely) {
            const merged = mergeRemoteWithLocal(remoteCats, get().categories, 'id');
            set({ categories: merged });
            return merged;
          }

          return get().categories;
        } catch {
          return get().categories;
        }
      },

      resolveOrCreateCategory: async (categoryInput, colorHint = '#00d4ff') => {
        const catName = String(categoryInput || '').trim();
        if (!catName) return null;

        const existingLocal = get().categories.find(
          (c) => String(c.name || '').toLowerCase() === catName.toLowerCase()
        );

        if (isSupabaseConfigured) {
          try {
            const { data: existingCat, error: findErr } = await supabase
              .from('categories')
              .select('*')
              .ilike('name', catName)
              .maybeSingle();

            if (!findErr && existingCat?.id) {
              return existingCat;
            }

            const { data: insertedCat, error: insErr } = await supabase
              .from('categories')
              .insert([{ name: catName, color: colorHint, icon: 'Package' }])
              .select('*')
              .maybeSingle();

            if (!insErr && insertedCat?.id) {
              set((state) => ({
                categories: state.categories.some((c) => c.id === insertedCat.id)
                  ? state.categories
                  : [...state.categories, insertedCat].sort((a, b) => a.name.localeCompare(b.name)),
              }));
              return insertedCat;
            }
          } catch {
            // fall through to local category resolution
          }
        }

        if (existingLocal) return existingLocal;

        const localCat = {
          id: `local-cat-${Date.now()}`,
          name: catName,
          description: '',
          color: colorHint,
          icon: 'Package',
          is_demo: false,
          is_local_only: true,
        };
        set((state) => ({
          categories: [...state.categories, localCat].sort((a, b) => a.name.localeCompare(b.name)),
        }));
        return localCat;
      },

      createProduct: async (productData) => {
        set({ loading: true });
        try {
          const stockNum = Math.max(0, Number(productData.stock) || 0);
          const thresholdNum = Math.max(1, Number(productData.threshold) || 10);
          const priceNum = Math.max(0, parseFloat(productData.price) || 0);
          const costNum = Math.max(0, parseFloat(productData.costPrice || productData.cost_price) || 0);
          const status = computeStockStatus(stockNum, thresholdNum);
          const warehouseLoc = productData.warehouse || 'Main Shelf';

          if (isSupabaseConfigured) {
            try {
              let resolvedCategoryId = productData.categoryId ? Number(productData.categoryId) : null;
              let resolvedCategoryName = productData.category || 'Uncategorized';
              let resolvedColor = productData.color || '#00d4ff';

              if (!resolvedCategoryId && productData.category) {
                const catObj = await get().resolveOrCreateCategory(productData.category, resolvedColor);
                if (catObj) {
                  resolvedCategoryId = Number.isFinite(Number(catObj.id)) ? Number(catObj.id) : null;
                  resolvedCategoryName = catObj.name;
                  resolvedColor = catObj.color || resolvedColor;
                }
              }

              const payload = {
                name: productData.name,
                sku: productData.sku,
                description: productData.description || '',
                price: priceNum,
                cost_price: costNum,
                category_id: resolvedCategoryId,
                image_url: productData.imageUrl || null,
                barcode: productData.barcode || null,
                is_active: true,
              };

              const { data: createdProduct, error } = await supabase
                .from('products')
                .insert([payload])
                .select('*, categories(*)')
                .single();

              if (!error && createdProduct) {
                await supabase.from('inventory').insert([
                  {
                    product_id: createdProduct.id,
                    quantity: stockNum,
                    low_stock_threshold: thresholdNum,
                    warehouse_location: warehouseLoc,
                  },
                ]);

                const formatted = {
                  id: createdProduct.id,
                  name: createdProduct.name,
                  sku: createdProduct.sku,
                  description: createdProduct.description || '',
                  price: priceNum,
                  costPrice: costNum,
                  category: createdProduct.categories?.name || resolvedCategoryName,
                  categoryId: createdProduct.category_id,
                  color: createdProduct.categories?.color || resolvedColor,
                  stock: stockNum,
                  threshold: thresholdNum,
                  warehouse: warehouseLoc,
                  imageUrl: createdProduct.image_url || '',
                  is_demo: false,
                  status,
                  createdAt: createdProduct.created_at,
                };

                set((state) => {
                  const deduped = state.products.filter((p) => p.id !== formatted.id);
                  const nextProducts = [formatted, ...deduped];
                  return {
                    products: nextProducts,
                    pagination: { ...state.pagination, totalItems: nextProducts.length },
                    hydrated: true,
                    loading: false,
                  };
                });

                useInventoryStore.getState().syncProductToInventory(formatted);
                return formatted;
              }
            } catch (supaErr) {
              console.warn('Supabase createProduct fallback:', supaErr.message);
            }
          }

          try {
            const apiRes = await api.createProduct({
              name: productData.name,
              sku: productData.sku,
              description: productData.description || '',
              price: priceNum,
              cost_price: costNum,
              initial_quantity: stockNum,
              low_stock_threshold: thresholdNum,
              warehouse_location: warehouseLoc,
            });
            await get().fetchProducts({ silent: true });
            await useInventoryStore.getState().fetchInventory({ silent: true });
            set({ loading: false });
            return apiRes.data || apiRes;
          } catch {
            // Local persistent fallback when backend/Supabase are offline or paused
            const catObj = await get().resolveOrCreateCategory(productData.category || 'General');
            const localProduct = {
              id: 800000 + (Date.now() % 1000000),
              name: productData.name,
              sku: productData.sku,
              description: productData.description || '',
              price: priceNum,
              costPrice: costNum,
              category: catObj?.name || productData.category || 'General',
              categoryId: catObj?.id || null,
              color: catObj?.color || productData.color || '#00d4ff',
              stock: stockNum,
              threshold: thresholdNum,
              warehouse: warehouseLoc,
              imageUrl: productData.imageUrl || '',
              is_demo: false,
              is_local_only: true,
              status,
              createdAt: new Date().toISOString(),
            };

            set((state) => {
              const nextProducts = [localProduct, ...state.products];
              return {
                products: nextProducts,
                pagination: { ...state.pagination, totalItems: nextProducts.length },
                hydrated: true,
                loading: false,
              };
            });

            useInventoryStore.getState().syncProductToInventory(localProduct);
            return localProduct;
          }
        } catch (err) {
          set({ loading: false, error: err.message });
          throw err;
        }
      },

      createCategory: async (categoryData) => {
        if (isSupabaseConfigured) {
          try {
            const { data, error } = await supabase
              .from('categories')
              .insert([
                {
                  name: categoryData.name,
                  description: categoryData.description || '',
                  icon: categoryData.icon || 'Package',
                  color: categoryData.color || '#00d4ff',
                },
              ])
              .select()
              .single();

            if (!error && data) {
              set((state) => ({
                categories: [...state.categories.filter((c) => c.id !== data.id), data],
              }));
              return data;
            }
          } catch {
            // fallback below
          }
        }
        return get().resolveOrCreateCategory(categoryData.name, categoryData.color || '#00d4ff');
      },

      updateProduct: async (id, updates) => {
        set({ loading: true });
        try {
          const existing = get().products.find((p) => String(p.id) === String(id));
          const stockNum = updates.stock !== undefined ? Math.max(0, Number(updates.stock) || 0) : undefined;
          const thresholdNum = updates.threshold !== undefined ? Math.max(1, Number(updates.threshold) || 10) : undefined;

          if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
            try {
              const dbUpdates = {};
              if (updates.name !== undefined) dbUpdates.name = updates.name;
              if (updates.sku !== undefined) dbUpdates.sku = updates.sku;
              if (updates.description !== undefined) dbUpdates.description = updates.description;
              if (updates.price !== undefined) dbUpdates.price = updates.price;
              if (updates.costPrice !== undefined) dbUpdates.cost_price = updates.costPrice;
              if (updates.imageUrl !== undefined) dbUpdates.image_url = updates.imageUrl || null;

              let catMeta = null;
              if (updates.category) {
                catMeta = await get().resolveOrCreateCategory(updates.category, updates.color || '#00d4ff');
                if (catMeta?.id && Number.isFinite(Number(catMeta.id))) {
                  dbUpdates.category_id = Number(catMeta.id);
                }
              }

              const { data, error } = await supabase
                .from('products')
                .update(dbUpdates)
                .eq('id', id)
                .select('*, categories(*)')
                .single();

              if (!error && data) {
                if (stockNum !== undefined || thresholdNum !== undefined || updates.warehouse !== undefined) {
                  const invPatch = {};
                  if (stockNum !== undefined) invPatch.quantity = stockNum;
                  if (thresholdNum !== undefined) invPatch.low_stock_threshold = thresholdNum;
                  if (updates.warehouse !== undefined) invPatch.warehouse_location = updates.warehouse;
                  await supabase.from('inventory').update(invPatch).eq('product_id', id);
                }

                let mergedProd = null;
                set((state) => ({
                  products: state.products.map((p) => {
                    if (String(p.id) !== String(id)) return p;
                    const nextStock = stockNum !== undefined ? stockNum : p.stock;
                    const nextThreshold = thresholdNum !== undefined ? thresholdNum : p.threshold;
                    mergedProd = {
                      ...p,
                      ...updates,
                      category: data.categories?.name || catMeta?.name || updates.category || p.category,
                      categoryId: data.category_id ?? p.categoryId,
                      color: data.categories?.color || catMeta?.color || p.color,
                      stock: nextStock,
                      threshold: nextThreshold,
                      status: computeStockStatus(nextStock, nextThreshold),
                    };
                    return mergedProd;
                  }),
                  loading: false,
                }));
                if (mergedProd) {
                  useInventoryStore.getState().syncProductToInventory(mergedProd);
                }
                return data;
              }
            } catch (supaErr) {
              console.warn('Supabase updateProduct fallback:', supaErr.message);
            }
          }

          // Local / showcase update with full Catalogue <-> Inventory sync
          let catObj = null;
          if (updates.category) {
            catObj = await get().resolveOrCreateCategory(updates.category, existing?.color || '#00d4ff');
          }

          let updatedObj = null;
          set((state) => ({
            products: state.products.map((p) => {
              if (String(p.id) !== String(id)) return p;
              const nextStock = stockNum !== undefined ? stockNum : p.stock;
              const nextThreshold = thresholdNum !== undefined ? thresholdNum : p.threshold;
              updatedObj = {
                ...p,
                ...updates,
                category: catObj?.name || updates.category || p.category,
                categoryId: catObj?.id ?? p.categoryId,
                color: catObj?.color || p.color,
                stock: nextStock,
                threshold: nextThreshold,
                status: computeStockStatus(nextStock, nextThreshold),
              };
              return updatedObj;
            }),
            loading: false,
          }));

          if (updatedObj) {
            useInventoryStore.getState().syncProductToInventory(updatedObj);
          }
          return updatedObj || updates;
        } catch (err) {
          set({ loading: false, error: err.message });
          throw err;
        }
      },

      deleteProduct: async (id) => {
        set({ loading: true });
        try {
          const existing = get().products.find((p) => String(p.id) === String(id));
          if (isSupabaseConfigured && Number(id) < 9000 && !existing?.is_local_only) {
            try {
              const { error } = await supabase.from('products').delete().eq('id', id);
              if (error) console.warn('Supabase deleteProduct warning:', error.message);
            } catch {
              // continue local removal
            }
          }
          set((state) => {
            const remaining = state.products.filter((p) => String(p.id) !== String(id));
            return {
              products: remaining,
              pagination: { ...state.pagination, currentPage: 1, totalItems: remaining.length },
              loading: false,
            };
          });
          useInventoryStore.getState().removeProductFromInventory(id);
        } catch (err) {
          set({ loading: false, error: err.message });
          throw err;
        }
      },

      subscribeRealtime: () => {
        if (!isSupabaseConfigured) return () => {};
        if (get().realtimeChannel) return () => {};

        try {
          const channel = supabase
            .channel('catalogue-realtime-channel')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
              get().fetchProducts({ silent: true });
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
              get().fetchCategories();
              get().fetchProducts({ silent: true });
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, () => {
              get().fetchProducts({ silent: true });
            })
            .subscribe();

          set({ realtimeChannel: channel });

          return () => {
            supabase.removeChannel(channel);
            set({ realtimeChannel: null });
          };
        } catch (err) {
          console.warn('Catalogue realtime subscription skipped:', err);
          return () => {};
        }
      },

      setFilter: (key, value) => {
        set((state) => ({
          filters: { ...state.filters, [key]: value },
          pagination: { ...state.pagination, currentPage: 1 },
        }));
      },

      searchProducts: (term) => {
        get().setFilter('search', term);
      },

      filterByCategory: (catIdOrName) => {
        get().setFilter('category', catIdOrName);
      },

      sortProducts: (sortBy) => {
        get().setFilter('sortBy', sortBy);
      },

      resetFilters: () => {
        set({
          filters: {
            search: '',
            category: 'all',
            sortBy: 'name-asc',
          },
        });
      },

      getFilteredProducts: () => {
        const { products, filters } = get();
        return products
          .filter((p) => {
            const matchesSearch =
              !filters.search ||
              String(p.name || '').toLowerCase().includes(filters.search.toLowerCase()) ||
              String(p.sku || '').toLowerCase().includes(filters.search.toLowerCase()) ||
              String(p.category || '').toLowerCase().includes(filters.search.toLowerCase());

            const matchesCategory =
              filters.category === 'all' ||
              String(p.category || '').toLowerCase() === String(filters.category).toLowerCase() ||
              (p.categoryId !== null && p.categoryId !== undefined && String(p.categoryId) === String(filters.category));

            return matchesSearch && matchesCategory;
          })
          .sort((a, b) => {
            switch (filters.sortBy) {
              case 'name-asc':
                return String(a.name || '').localeCompare(String(b.name || ''));
              case 'name-desc':
                return String(b.name || '').localeCompare(String(a.name || ''));
              case 'price-asc':
                return (Number(a.price) || 0) - (Number(b.price) || 0);
              case 'price-desc':
                return (Number(b.price) || 0) - (Number(a.price) || 0);
              case 'stock-asc':
                return (Number(a.stock) || 0) - (Number(b.stock) || 0);
              case 'stock-desc':
                return (Number(b.stock) || 0) - (Number(a.stock) || 0);
              default:
                return 0;
            }
          });
      },
    }),
    {
      name: 'shop-catalogue-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        products: state.products,
        categories: state.categories,
        hydrated: state.hydrated,
      }),
    }
  )
);

registerCatalogueBridge({
  getProducts: () => useCatalogueStore.getState().products || [],
  syncStock: (productId, stock, status) => {
    useCatalogueStore.setState((state) => ({
      products: state.products.map((p) =>
        String(p.id) !== String(productId) ? p : { ...p, stock, status }
      ),
    }));
  },
});

export default useCatalogueStore;
