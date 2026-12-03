// Shared normalization, demo identification, and cross-store sync helpers

export const DEMO_SKUS = [
  'GRC-001',
  'GRC-002',
  'GRC-003',
  'GRC-004',
  'BEV-001',
  'BEV-002',
  'DRY-001',
  'DRY-002',
  'SNK-001',
  'SNK-002',
  'SNK-003',
  'HSH-001',
  'HSH-002',
  'HSH-003',
];

const DEMO_SKU_SET = new Set(DEMO_SKUS);
const DEMO_TAX_ID_SET = new Set(['CUST-101', 'CUST-102', 'CUST-103', 'CUST-104', 'CUST-105', 'CUST-106']);
const DEMO_SUPPLIER_EMAIL_SET = new Set([
  'orders@annapurnawholesale.example',
  'supply@dailyfresh.example',
  'sales@citymartsupply.example',
]);

export function inferIsDemoRecord(row) {
  if (!row || typeof row !== 'object') return false;
  if (row.is_demo) return true;
  if (row.sku && DEMO_SKU_SET.has(String(row.sku))) return true;
  if (row.tax_id && DEMO_TAX_ID_SET.has(String(row.tax_id))) return true;
  if (row.email && DEMO_SUPPLIER_EMAIL_SET.has(String(row.email))) return true;
  if (String(row.invoice_number || '').startsWith('INV-DEMO-')) return true;
  if (String(row.purchase_number || '').startsWith('PO-DEMO-')) return true;
  if (String(row.id || '').startsWith('demo-')) return true;
  return false;
}

// Lightweight bridge to break catalogueStore <-> inventoryStore circular dynamic imports
let _catalogueBridge = {
  getProducts: () => [],
  syncStock: () => {},
};

export function registerCatalogueBridge(bridge) {
  _catalogueBridge = { ..._catalogueBridge, ...bridge };
}

export function getCatalogueProductsSnapshot() {
  return _catalogueBridge.getProducts ? _catalogueBridge.getProducts() : [];
}

export function notifyCatalogueStockChange(productId, stock, status) {
  if (_catalogueBridge.syncStock) {
    _catalogueBridge.syncStock(productId, stock, status);
  }
}

/**
 * Normalizes any inventory shape (Supabase inventory join, Supabase products join,
 * Flask inventory_with_products view, or client product object) into one canonical shape
 * consumed by InventoryPage, DashboardPage, and 3D visualizers.
 */
export function normalizeInventoryItem(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const prod =
    raw.products && typeof raw.products === 'object'
      ? Array.isArray(raw.products)
        ? raw.products[0] || {}
        : raw.products
      : {};

  const cat =
    prod.categories && typeof prod.categories === 'object'
      ? prod.categories
      : raw.categories && typeof raw.categories === 'object'
      ? raw.categories
      : {};

  const quantity = Math.max(
    0,
    Number(raw.quantity ?? raw.stock ?? 0) || 0
  );
  const threshold = Math.max(
    1,
    Number(raw.threshold ?? raw.low_stock_threshold ?? 10) || 10
  );

  const productId = raw.productId ?? raw.product_id ?? prod.id ?? raw.id;
  const inventoryId = raw.id ?? raw.inventory_id ?? productId;

  const name =
    raw.name ||
    raw.product_name ||
    prod.name ||
    'Unnamed Item';

  const sku =
    raw.sku ||
    prod.sku ||
    `SKU-${productId ?? 'NEW'}`;

  const category =
    raw.category ||
    raw.category_name ||
    cat.name ||
    'General';

  const categoryColor =
    raw.categoryColor ||
    raw.category_color ||
    cat.color ||
    '#00d4ff';

  const unitPrice = parseFloat(raw.unitPrice ?? raw.price ?? prod.price ?? 0) || 0;
  const costPrice = parseFloat(raw.costPrice ?? raw.cost_price ?? prod.cost_price ?? 0) || 0;
  const warehouse = raw.warehouse || raw.warehouse_location || 'Main Shelf';
  const lastRestocked =
    raw.lastRestocked ||
    raw.last_restocked_at ||
    raw.inventory_updated_at ||
    raw.updated_at ||
    raw.createdAt ||
    raw.created_at ||
    null;

  const status = computeStockStatus(quantity, threshold);
  const isDemo = Boolean(
    raw.is_demo ||
      prod.is_demo ||
      DEMO_SKU_SET.has(String(sku)) ||
      Number(productId) >= 9000
  );

  return {
    id: inventoryId,
    productId,
    name: String(name),
    sku: String(sku),
    category: String(category),
    categoryColor: String(categoryColor),
    quantity,
    threshold,
    unitPrice,
    costPrice,
    warehouse: String(warehouse),
    is_demo: isDemo,
    is_local_only: Boolean(raw.is_local_only || prod.is_local_only || Number(productId) >= 9000),
    status,
    lastRestocked,
  };
}

/**
 * Converts a Catalogue product object cleanly into a canonical Inventory item.
 */
export function productToInventoryItem(product) {
  if (!product) return null;
  return normalizeInventoryItem({
    id: product.inventoryId ?? product.id,
    productId: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    categoryColor: product.color,
    quantity: product.stock,
    threshold: product.threshold,
    unitPrice: product.price,
    costPrice: product.costPrice,
    warehouse: product.warehouse,
    is_demo: product.is_demo,
    is_local_only: product.is_local_only,
    lastRestocked: product.createdAt,
  });
}

/**
 * Merges freshly fetched remote Supabase rows with existing client rows so that
 * active local showcase records (id >= 9000) or offline user entries (is_local_only)
 * are never wiped when switching tabs or when Supabase is empty/paused.
 */
export function mergeRemoteWithLocal(remoteRows = [], existingRows = [], idField = 'id') {
  const remoteList = Array.isArray(remoteRows) ? remoteRows : [];
  const currentList = Array.isArray(existingRows) ? existingRows : [];
  const remoteHasDemo = remoteList.some((r) => inferIsDemoRecord(r));

  const preservedLocal = currentList.filter((item) => {
    if (!item) return false;
    const idVal = Number(item[idField]);
    const isDemoLocal = Boolean(item.is_demo) && (idVal >= 9000 || String(item[idField]).startsWith('demo-'));
    if (isDemoLocal && !remoteHasDemo) return true;
    if (item.is_local_only) return true;
    return false;
  });

  if (remoteList.length === 0) {
    return preservedLocal;
  }

  const seenIds = new Set(remoteList.map((r) => String(r[idField])));
  const nonDuplicateLocal = preservedLocal.filter((l) => !seenIds.has(String(l[idField])));
  return [...nonDuplicateLocal, ...remoteList];
}

/**
 * Computes stock status string consistently from quantity & threshold.
 */
export function computeStockStatus(quantity, threshold = 10) {
  const qty = Math.max(0, Number(quantity) || 0);
  const th = Math.max(1, Number(threshold) || 10);
  if (qty === 0) return 'out_of_stock';
  if (qty <= th) return 'low_stock';
  return 'in_stock';
}
