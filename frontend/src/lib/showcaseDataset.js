// Helper that constructs the multi-week Everyday Local Shop Showcase dataset
// deterministically when running in local presentation fallback mode.
// Uses identical kirana items, customer/supplier directory, and reconciled Purchases - Sales = Stock math.

function lcgNext(seed) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

export function createOptInLocalShowcasePayload() {
  const now = new Date();
  now.setUTCMinutes(0, 0, 0);
  const dayMs = 86400 * 1000;

  const categories = [
    {
      id: 'demo-cat-1',
      name: 'Groceries & Staples',
      description: 'Basmati rice, pulses, cooking oils, and whole wheat flour',
      color: '#00d4ff',
      icon: 'Package',
      is_demo: true,
    },
    {
      id: 'demo-cat-2',
      name: 'Beverages & Dairy',
      description: 'Filter coffee, masala chai leaves, fresh milk, and curd',
      color: '#00ff88',
      icon: 'Coffee',
      is_demo: true,
    },
    {
      id: 'demo-cat-3',
      name: 'Snacks & Packaged Foods',
      description: 'Roasted chana mix, salted biscuits, and fresh farm eggs',
      color: '#ffaa00',
      icon: 'Cookie',
      is_demo: true,
    },
    {
      id: 'demo-cat-4',
      name: 'Household & Daily Essentials',
      description: 'Dishwash bars, bath soaps, and laundry detergent packs',
      color: '#ff006e',
      icon: 'Sparkles',
      is_demo: true,
    },
  ];

  const createdAgoIso = new Date(now.getTime() - 51 * dayMs).toISOString();

  const products = [
    {
      id: 9001, name: 'Basmati Rice (5kg)', sku: 'GRC-001',
      description: 'Long-grain aged aromatic basmati rice family bag (5kg).',
      price: 12.50, costPrice: 9.20, category: 'Groceries & Staples', categoryId: 'demo-cat-1',
      color: '#00d4ff', stock: 34, threshold: 10, warehouse: 'Aisle 1 - Grains',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.4, morningBias: 0.35,
    },
    {
      id: 9002, name: 'Toor Dal (1kg)', sku: 'GRC-002',
      description: 'Unpolished farm-grade split pigeon peas 1kg pouch.',
      price: 3.40, costPrice: 2.30, category: 'Groceries & Staples', categoryId: 'demo-cat-1',
      color: '#00d4ff', stock: 7, threshold: 12, warehouse: 'Aisle 1 - Pulses',
      status: 'low_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 3.1, morningBias: 0.4,
    },
    {
      id: 9003, name: 'Sunflower Cooking Oil (1L)', sku: 'GRC-003',
      description: 'Light refined sunflower oil vitamin-enriched 1L bottle.',
      price: 4.80, costPrice: 3.40, category: 'Groceries & Staples', categoryId: 'demo-cat-1',
      color: '#00d4ff', stock: 0, threshold: 10, warehouse: 'Aisle 1 - Oils',
      status: 'out_of_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.7, morningBias: 0.3,
    },
    {
      id: 9004, name: 'Whole Wheat Atta (5kg)', sku: 'GRC-004',
      description: 'Stone-milled 100% whole wheat chakki atta 5kg pack.',
      price: 7.20, costPrice: 5.10, category: 'Groceries & Staples', categoryId: 'demo-cat-1',
      color: '#00d4ff', stock: 26, threshold: 10, warehouse: 'Aisle 1 - Flour',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.2, morningBias: 0.35,
    },
    {
      id: 9005, name: 'Filter Coffee Powder (250g)', sku: 'BEV-001',
      description: 'Traditional South Indian roast and chicory filter coffee blend.',
      price: 6.50, costPrice: 4.20, category: 'Beverages & Dairy', categoryId: 'demo-cat-2',
      color: '#00ff88', stock: 18, threshold: 8, warehouse: 'Aisle 2 - Tea & Coffee',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 1.6, morningBias: 0.65,
    },
    {
      id: 9006, name: 'Masala Chai Tea Leaves (500g)', sku: 'BEV-002',
      description: 'Assam CTC tea leaves infused with cardamom and ginger spice.',
      price: 5.90, costPrice: 3.80, category: 'Beverages & Dairy', categoryId: 'demo-cat-2',
      color: '#00ff88', stock: 6, threshold: 10, warehouse: 'Aisle 2 - Tea & Coffee',
      status: 'low_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.3, morningBias: 0.6,
    },
    {
      id: 9007, name: 'Fresh Toned Milk (500ml)', sku: 'DRY-001',
      description: 'Daily pasteurized toned milk pouch 500ml chilled.',
      price: 1.20, costPrice: 0.85, category: 'Beverages & Dairy', categoryId: 'demo-cat-2',
      color: '#00ff88', stock: 8, threshold: 15, warehouse: 'Chiller Bay 1',
      status: 'low_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 7.4, morningBias: 0.8,
    },
    {
      id: 9008, name: 'Set Curd / Dahi (400g)', sku: 'DRY-002',
      description: 'Thick creamy homogenized fresh set curd tub 400g.',
      price: 1.60, costPrice: 1.05, category: 'Beverages & Dairy', categoryId: 'demo-cat-2',
      color: '#00ff88', stock: 0, threshold: 12, warehouse: 'Chiller Bay 2',
      status: 'out_of_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 4.8, morningBias: 0.55,
    },
    {
      id: 9009, name: 'Roasted Chana & Sprouts Mix', sku: 'SNK-001',
      description: 'Crunchy spiced roasted chickpea and moong tea-time snack.',
      price: 2.20, costPrice: 1.30, category: 'Snacks & Packaged Foods', categoryId: 'demo-cat-3',
      color: '#ffaa00', stock: 22, threshold: 10, warehouse: 'Aisle 3 - Snacks',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.5, morningBias: 0.25,
    },
    {
      id: 9010, name: 'Salted Biscuits Pack', sku: 'SNK-002',
      description: 'Crisp oven-baked light salted tea biscuits family pack.',
      price: 1.10, costPrice: 0.65, category: 'Snacks & Packaged Foods', categoryId: 'demo-cat-3',
      color: '#ffaa00', stock: 32, threshold: 15, warehouse: 'Aisle 3 - Bakery',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 4.5, morningBias: 0.45,
    },
    {
      id: 9011, name: 'Whole Eggs (Tray of 12)', sku: 'SNK-003',
      description: 'Farm-fresh white shell eggs hygienically packed tray of 12.',
      price: 3.60, costPrice: 2.50, category: 'Snacks & Packaged Foods', categoryId: 'demo-cat-3',
      color: '#ffaa00', stock: 4, threshold: 10, warehouse: 'Cooler Rack 1',
      status: 'low_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 3.4, morningBias: 0.75,
    },
    {
      id: 9012, name: 'Dishwash Liquid Bar', sku: 'HSH-001',
      description: 'Concentrated lime grease-cutter dishwashing bar & gel combo.',
      price: 1.80, costPrice: 1.10, category: 'Household & Daily Essentials', categoryId: 'demo-cat-4',
      color: '#ff006e', stock: 28, threshold: 12, warehouse: 'Aisle 4 - Cleaning',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.6, morningBias: 0.3,
    },
    {
      id: 9013, name: 'Bath Soap Pack', sku: 'HSH-002',
      description: 'Mild sandalwood & glycerin nourishing bathing soap value pack.',
      price: 4.25, costPrice: 2.75, category: 'Household & Daily Essentials', categoryId: 'demo-cat-4',
      color: '#ff006e', stock: 0, threshold: 10, warehouse: 'Aisle 4 - Personal Care',
      status: 'out_of_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 2.1, morningBias: 0.25,
    },
    {
      id: 9014, name: 'Laundry Detergent (1kg)', sku: 'HSH-003',
      description: 'Low-foam enzymes front & top load washing detergent powder 1kg.',
      price: 5.40, costPrice: 3.60, category: 'Household & Daily Essentials', categoryId: 'demo-cat-4',
      color: '#ff006e', stock: 20, threshold: 10, warehouse: 'Aisle 4 - Laundry',
      status: 'in_stock', is_demo: true, createdAt: createdAgoIso, dailyRate: 1.9, morningBias: 0.25,
    },
  ];

  const inventory = products.map((p, i) => ({
    id: 9100 + i,
    productId: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    categoryColor: p.color,
    quantity: p.stock,
    threshold: p.threshold,
    unitPrice: p.price,
    costPrice: p.costPrice,
    warehouse: p.warehouse,
    status: p.status,
    lastRestocked: p.createdAt,
    is_demo: true,
    is_local_only: true,
  }));

  const customers = [
    { id: 9201, name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '+1-555-234-8910', address: '42 Maple Street', city: 'Springfield', tax_id: 'CUST-101', notes: 'Weekly family grocery shopper', is_demo: true },
    { id: 9202, name: 'Marcus Bennett', email: 'marcus.b@example.com', phone: '+1-555-390-4412', address: '118 Oak Avenue', city: 'Springfield', tax_id: 'CUST-102', notes: 'Local tea stall owner buying milk & chai', is_demo: true },
    { id: 9203, name: 'Elena Alvarez', email: 'elena.a@example.com', phone: '+1-555-774-1920', address: '905 Pinecrest Rd', city: 'Riverside', tax_id: 'CUST-103', notes: 'Monthly bulk grains & household buyer', is_demo: true },
    { id: 9204, name: 'Rajesh Verma', email: 'rajesh.v@example.com', phone: '+1-555-482-3109', address: '17 Cedar Lane', city: 'Springfield', tax_id: 'CUST-104', notes: 'Morning fresh milk, eggs & coffee regular', is_demo: true },
    { id: 9205, name: 'Nadia Kapoor', email: 'nadia.k@example.com', phone: '+1-555-619-7402', address: '204 Birch Court', city: 'Oakridge', tax_id: 'CUST-105', notes: 'Evening snacks & household staples customer', is_demo: true },
    { id: 9206, name: 'Tomas Rivera', email: 'tomas.r@example.com', phone: '+1-555-845-2201', address: '61 Elm Boulevard', city: 'Riverside', tax_id: 'CUST-106', notes: 'Neighborhood restaurant & kitchen refills', is_demo: true },
  ];

  const suppliers = [
    { id: 9301, name: 'Annapurna Grain & Staples Wholesale', contact_person: 'Rohan Patel', email: 'orders@annapurnawholesale.example', phone: '+1-800-555-1201', address: '700 Mandi Road', city: 'Metro Park', payment_terms: 'Net 30', is_demo: true },
    { id: 9302, name: 'DailyFresh Dairy & Beverages Co.', contact_person: 'Hannah Brooks', email: 'supply@dailyfresh.example', phone: '+1-800-555-3349', address: '88 Cold Chain Way', city: 'Riverside', payment_terms: 'Net 15', is_demo: true },
    { id: 9303, name: 'CityMart Snacks & Home Needs', contact_person: 'David Kim', email: 'sales@citymartsupply.example', phone: '+1-800-555-8820', address: '210 Commerce Cir', city: 'Springfield', payment_terms: 'Net 30', is_demo: true },
  ];

  const prodRef = (id) => {
    const found = products.find((p) => p.id === id);
    return { id: found.id, name: found.name, sku: found.sku };
  };

  // Generate 50 calendar days of realistic local shop sales
  const numDays = 50;
  const soldTotals = Object.fromEntries(products.map((p) => [p.id, 0]));
  const sales = [];
  let seed = 20261203;
  let invSeq = 2001;
  let saleId = 9501;

  for (let daysAgo = numDays - 1; daysAgo >= 0; daysAgo -= 1) {
    const dayDt = new Date(now.getTime() - daysAgo * dayMs);
    const jsDow = dayDt.getUTCDay(); // 0=Sun..6=Sat
    const dowMon0 = (jsDow + 6) % 7; // 0=Mon..6=Sun
    const dom = dayDt.getUTCDate();
    const progress = (numDays - 1 - daysAgo) / Math.max(1, numDays - 1);

    const growthFactor = 0.88 + progress * 0.34;
    const weekendFactor = dowMon0 >= 5 ? 1.48 : dowMon0 === 4 ? 1.22 : 1.0;
    const paydayFactor = dom <= 6 ? 1.24 : dom >= 18 && dom <= 23 ? 0.94 : 1.0;
    const demandMult = growthFactor * weekendFactor * paydayFactor;

    const billsToday = dowMon0 >= 5 || dom <= 4 ? 3 : 2;
    for (let slot = 0; slot < billsToday; slot += 1) {
      const hour = slot === 0 ? 9 : billsToday === 3 && slot === 1 ? 13 : 19;
      const minute = (daysAgo * 17 + slot * 23) % 55;
      const billDt = new Date(dayDt);
      billDt.setUTCHours(hour, minute, 0, 0);

      const custIdx = (daysAgo * 3 + slot + dowMon0) % customers.length;
      const custObj = customers[custIdx];
      const payMethod = ['upi', 'cash', 'card'][(invSeq + slot) % 3];

      const lines = [];
      for (const p of products) {
        seed = lcgNext(seed);
        const r = seed / 4294967296;
        const slotWeight = slot === 0 ? p.morningBias : 1.0 - p.morningBias * 0.45;
        const prob = Math.min(0.88, (p.dailyRate / (2.4 * billsToday)) * demandMult * (0.55 + slotWeight));
        if (r < prob) {
          seed = lcgNext(seed);
          const r2 = seed / 4294967296;
          const qty = Math.min(10, Math.max(1, Math.round((p.dailyRate * demandMult * (0.38 + r2 * 0.62)) / billsToday)));
          lines.push({ product_id: p.id, quantity: qty });
        }
      }

      if (lines.length < 2) {
        const pair = slot === 0 ? [9007, 9010] : [9001, 9006];
        for (const pid of pair) {
          if (!lines.some((x) => x.product_id === pid)) {
            const pObj = products.find((pr) => pr.id === pid);
            lines.push({ product_id: pid, quantity: pObj.price < 3.0 ? 2 : 1 });
          }
        }
      }

      const prodMap = Object.fromEntries(products.map((p) => [p.id, p]));
      let subtotal = 0;
      let totalCost = 0;
      const saleItems = lines.map((it, idx) => {
        const p = prodMap[it.product_id];
        soldTotals[p.id] += it.quantity;
        const linePrice = Number((it.quantity * p.price).toFixed(2));
        subtotal += linePrice;
        totalCost += it.quantity * p.costPrice;
        return {
          id: saleId * 100 + idx,
          sale_id: saleId,
          product_id: p.id,
          quantity: it.quantity,
          unit_price: p.price,
          unit_cost: p.costPrice,
          total_price: linePrice,
          products: prodRef(p.id),
        };
      });

      sales.push({
        id: saleId,
        invoice_number: `INV-DEMO-${invSeq}`,
        customer_id: custObj.id,
        customers: custObj,
        sale_date: billDt.toISOString(),
        subtotal: Number(subtotal.toFixed(2)),
        tax_rate: 0,
        tax_amount: 0,
        discount_amount: 0,
        total_amount: Number(subtotal.toFixed(2)),
        total_cost: Number(totalCost.toFixed(2)),
        payment_method: payMethod,
        payment_status: 'paid',
        is_demo: true,
        sale_items: saleItems,
      });

      invSeq += 1;
      saleId += 1;
    }
  }

  sales.reverse();

  // Reconcile Purchases across multi-week PO restock batches so Purchases - Sales === stock
  const poDays = [51, 44, 37, 30, 23, 17, 11, 6, 2];
  const catSupplierMap = {
    'Groceries & Staples': 0,
    'Beverages & Dairy': 1,
    'Snacks & Packaged Foods': 2,
    'Household & Daily Essentials': 2,
  };

  const prodPoAlloc = {};
  for (const p of products) {
    const totalNeeded = soldTotals[p.id] + p.stock;
    let candidateDays = [51, 30, 17, 6];
    if (p.stock === 0) {
      candidateDays = [51, 37, 23, 11];
    } else if (p.category === 'Beverages & Dairy' || p.category === 'Snacks & Packaged Foods') {
      candidateDays = [51, 44, 37, 23, 17, 11, 6, 2];
    }
    const baseBatch = Math.floor(totalNeeded / candidateDays.length);
    const rem = totalNeeded % candidateDays.length;
    prodPoAlloc[p.id] = candidateDays
      .map((d, idx) => ({ day: d, qty: baseBatch + (idx < rem ? 1 : 0) }))
      .filter((x) => x.qty > 0);
  }

  const purchases = [];
  let poSeq = 1001;
  let poId = 9401;
  for (const pdDay of poDays) {
    for (let supIdx = 0; supIdx < 3; supIdx += 1) {
      const poItems = [];
      let itemId = 1;
      for (const p of products) {
        if (catSupplierMap[p.category] !== supIdx) continue;
        for (const alloc of prodPoAlloc[p.id]) {
          if (alloc.day === pdDay) {
            poItems.push({
              id: poId * 100 + itemId,
              product_id: p.id,
              quantity: alloc.qty,
              unit_cost: p.costPrice,
              total_cost: Number((alloc.qty * p.costPrice).toFixed(2)),
              products: prodRef(p.id),
            });
            itemId += 1;
          }
        }
      }
      if (!poItems.length) continue;

      const poDt = new Date(now.getTime() - pdDay * dayMs);
      poDt.setUTCHours(7, 30, 0, 0);
      const subtotal = Number(poItems.reduce((acc, it) => acc + it.total_cost, 0).toFixed(2));
      purchases.push({
        id: poId,
        purchase_number: `PO-DEMO-${poSeq}`,
        supplier_id: suppliers[supIdx].id,
        suppliers: suppliers[supIdx],
        purchase_date: poDt.toISOString(),
        subtotal,
        tax_rate: 0,
        tax_amount: 0,
        discount_amount: 0,
        total_amount: subtotal,
        payment_method: ['bank_transfer', 'card', 'upi'][supIdx % 3],
        status: 'received',
        is_demo: true,
        purchase_items: poItems,
      });
      poSeq += 1;
      poId += 1;
    }
  }

  return { categories, products, inventory, customers, suppliers, purchases, sales };
}
