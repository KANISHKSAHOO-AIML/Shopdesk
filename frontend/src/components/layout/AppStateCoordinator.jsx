import { useEffect } from 'react';
import useShowcaseStore from '../../stores/showcaseStore';
import useCatalogueStore from '../../stores/catalogueStore';
import useInventoryStore from '../../stores/inventoryStore';
import useRelationshipsStore from '../../stores/relationshipsStore';
import useTransactionsStore from '../../stores/transactionsStore';
import useAnalyticsStore from '../../stores/analyticsStore';

let bootstrapPromise = null;

/**
 * Mounted once at MainLayout level so switching between tabs shares persistent state,
 * syncs Supabase + Realtime cleanly (even under React 18 StrictMode double-effects),
 * and never forces the user to re-click "Load Showcase Data".
 */
export const AppStateCoordinator = () => {
  useEffect(() => {
    let cancelled = false;

    const runBootstrap = async () => {
      if (!bootstrapPromise) {
        bootstrapPromise = (async () => {
          await useShowcaseStore.getState().checkShowcaseStatus();
          if (cancelled) return;

          await Promise.allSettled([
            useCatalogueStore.getState().fetchCategories(),
            useCatalogueStore.getState().fetchProducts({ silent: true }),
            useInventoryStore.getState().fetchInventory({ silent: true }),
            useRelationshipsStore.getState().fetchCustomers('', { silent: true }),
            useRelationshipsStore.getState().fetchSuppliers('', { silent: true }),
            useTransactionsStore.getState().fetchSales({}, { silent: true }),
            useTransactionsStore.getState().fetchPurchases({}, { silent: true }),
          ]);

          if (cancelled) return;
          await Promise.allSettled([
            useRelationshipsStore.getState().fetchPeriodicReport({ granularity: 'daily' }),
            useAnalyticsStore.getState().fetchInsights(),
          ]);
        })();
      }
      await bootstrapPromise;
    };

    runBootstrap();

    const unsubCat = useCatalogueStore.getState().subscribeRealtime();
    const unsubInv = useInventoryStore.getState().subscribeRealtime();

    return () => {
      cancelled = true;
      bootstrapPromise = null;
      if (typeof unsubCat === 'function') unsubCat();
      if (typeof unsubInv === 'function') unsubInv();
    };
  }, []);

  return null;
};

export default AppStateCoordinator;
