-- ==============================================================================
-- OPT-IN SHOWCASE / DEMO DATA SEED & RESET MODULE (EVERYDAY LOCAL SHOP)
-- ==============================================================================
-- Provides user-triggered PostgreSQL RPCs `seed_showcase_demo_data()` and
-- `clear_showcase_demo_data()`. Zero rows are inserted automatically when this
-- script runs; showcase records are only created when explicitly triggered from UI.
-- All demo rows are tagged `is_demo = true` so clearing never touches real data.
-- ==============================================================================

-- 1. Ensure `is_demo` flag exists cleanly across all core tables
DO $$
DECLARE
    v_tbl TEXT;
    v_tables TEXT[] := ARRAY[
        'categories',
        'products',
        'inventory',
        'inventory_transactions',
        'customers',
        'suppliers',
        'purchases',
        'sales'
    ];
BEGIN
    FOREACH v_tbl IN ARRAY v_tables LOOP
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = v_tbl AND column_name = 'is_demo'
        ) THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false', v_tbl);
        END IF;
    END LOOP;
END $$;

-- 2. RPC: Populate Realistic Everyday Local Shop Showcase Dataset (Opt-In)
CREATE OR REPLACE FUNCTION public.seed_showcase_demo_data()
RETURNS JSON AS $$
DECLARE
    v_existing INTEGER := 0;
    v_cat_groceries INTEGER;
    v_cat_bevdairy INTEGER;
    v_cat_snacks INTEGER;
    v_cat_household INTEGER;

    v_p_rice INTEGER;
    v_p_dal INTEGER;
    v_p_oil INTEGER;
    v_p_atta INTEGER;
    v_p_coffee INTEGER;
    v_p_chai INTEGER;
    v_p_milk INTEGER;
    v_p_curd INTEGER;
    v_p_chana INTEGER;
    v_p_biscuits INTEGER;
    v_p_eggs INTEGER;
    v_p_dish INTEGER;
    v_p_soap INTEGER;
    v_p_detergent INTEGER;

    v_c1 INTEGER;
    v_c2 INTEGER;
    v_c3 INTEGER;

    v_s1 INTEGER;
    v_s2 INTEGER;
    v_s3 INTEGER;

    v_po1 INTEGER;
    v_po2 INTEGER;
    v_po3 INTEGER;

    v_inv_id INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_existing FROM public.products WHERE is_demo = true;
    IF v_existing > 0 THEN
        RETURN json_build_object(
            'success', true,
            'already_seeded', true,
            'message', 'Showcase demo data is already active.',
            'products_count', v_existing
        );
    END IF;

    -- A. Categories (4 Everyday Shop Categories)
    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Groceries & Staples', 'Basmati rice, pulses, cooking oils, and whole wheat flour', 'Package', '#00d4ff', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo
    RETURNING id INTO v_cat_groceries;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Beverages & Dairy', 'Filter coffee, masala chai leaves, fresh milk, and curd', 'Coffee', '#00ff88', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo
    RETURNING id INTO v_cat_bevdairy;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Snacks & Packaged Foods', 'Roasted chana mix, salted biscuits, and fresh farm eggs', 'Cookie', '#ffaa00', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo
    RETURNING id INTO v_cat_snacks;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Household & Daily Essentials', 'Dishwash bars, bath soaps, and laundry detergent packs', 'Sparkles', '#ff006e', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo
    RETURNING id INTO v_cat_household;

    -- B. Products (14 Everyday Local Shop & Grocery Products)
    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Basmati Rice (5kg)', 'GRC-001', 'Long-grain aged aromatic basmati rice family bag (5kg).', v_cat_groceries, 12.50, 9.20, true, true)
    RETURNING id INTO v_p_rice;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Toor Dal (1kg)', 'GRC-002', 'Unpolished farm-grade split pigeon peas 1kg pouch.', v_cat_groceries, 3.40, 2.30, true, true)
    RETURNING id INTO v_p_dal;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Sunflower Cooking Oil (1L)', 'GRC-003', 'Light refined sunflower oil vitamin-enriched 1L bottle.', v_cat_groceries, 4.80, 3.40, true, true)
    RETURNING id INTO v_p_oil;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Whole Wheat Atta (5kg)', 'GRC-004', 'Stone-milled 100% whole wheat chakki atta 5kg pack.', v_cat_groceries, 7.20, 5.10, true, true)
    RETURNING id INTO v_p_atta;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Filter Coffee Powder (250g)', 'BEV-001', 'Traditional South Indian roast and chicory filter coffee blend.', v_cat_bevdairy, 6.50, 4.20, true, true)
    RETURNING id INTO v_p_coffee;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Masala Chai Tea Leaves (500g)', 'BEV-002', 'Assam CTC tea leaves infused with cardamom and ginger spice.', v_cat_bevdairy, 5.90, 3.80, true, true)
    RETURNING id INTO v_p_chai;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Fresh Toned Milk (500ml)', 'DRY-001', 'Daily pasteurized toned milk pouch 500ml chilled.', v_cat_bevdairy, 1.20, 0.85, true, true)
    RETURNING id INTO v_p_milk;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Set Curd / Dahi (400g)', 'DRY-002', 'Thick creamy homogenized fresh set curd tub 400g.', v_cat_bevdairy, 1.60, 1.05, true, true)
    RETURNING id INTO v_p_curd;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Roasted Chana & Sprouts Mix', 'SNK-001', 'Crunchy spiced roasted chickpea and moong tea-time snack.', v_cat_snacks, 2.20, 1.30, true, true)
    RETURNING id INTO v_p_chana;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Salted Biscuits Pack', 'SNK-002', 'Crisp oven-baked light salted tea biscuits family pack.', v_cat_snacks, 1.10, 0.65, true, true)
    RETURNING id INTO v_p_biscuits;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Whole Eggs (Tray of 12)', 'SNK-003', 'Farm-fresh white shell eggs hygienically packed tray of 12.', v_cat_snacks, 3.60, 2.50, true, true)
    RETURNING id INTO v_p_eggs;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Dishwash Liquid Bar', 'HSH-001', 'Concentrated lime grease-cutter dishwashing bar & gel combo.', v_cat_household, 1.80, 1.10, true, true)
    RETURNING id INTO v_p_dish;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Bath Soap Pack', 'HSH-002', 'Mild sandalwood & glycerin nourishing bathing soap value pack.', v_cat_household, 4.25, 2.75, true, true)
    RETURNING id INTO v_p_soap;

    INSERT INTO public.products (name, sku, description, category_id, price, cost_price, is_active, is_demo)
    VALUES ('Laundry Detergent (1kg)', 'HSH-003', 'Low-foam enzymes front & top load washing detergent powder 1kg.', v_cat_household, 5.40, 3.60, true, true)
    RETURNING id INTO v_p_detergent;

    -- Initialize inventory shelves & reorder thresholds at 0 before replaying POs + Sales
    INSERT INTO public.inventory (product_id, quantity, low_stock_threshold, reorder_point, warehouse_location, is_demo)
    VALUES
        (v_p_rice, 0, 10, 5, 'Aisle 1 - Grains', true),
        (v_p_dal, 0, 12, 6, 'Aisle 1 - Pulses', true),
        (v_p_oil, 0, 10, 5, 'Aisle 1 - Oils', true),
        (v_p_atta, 0, 10, 5, 'Aisle 1 - Flour', true),
        (v_p_coffee, 0, 8, 4, 'Aisle 2 - Tea & Coffee', true),
        (v_p_chai, 0, 10, 5, 'Aisle 2 - Tea & Coffee', true),
        (v_p_milk, 0, 15, 8, 'Chiller Bay 1', true),
        (v_p_curd, 0, 12, 6, 'Chiller Bay 2', true),
        (v_p_chana, 0, 10, 5, 'Aisle 3 - Snacks', true),
        (v_p_biscuits, 0, 15, 8, 'Aisle 3 - Bakery', true),
        (v_p_eggs, 0, 10, 5, 'Cooler Rack 1', true),
        (v_p_dish, 0, 12, 6, 'Aisle 4 - Cleaning', true),
        (v_p_soap, 0, 10, 5, 'Aisle 4 - Personal Care', true),
        (v_p_detergent, 0, 10, 5, 'Aisle 4 - Laundry', true)
    ON CONFLICT (product_id) DO UPDATE SET
        low_stock_threshold = EXCLUDED.low_stock_threshold,
        warehouse_location = EXCLUDED.warehouse_location,
        is_demo = true;

    -- C. Customers & Suppliers
    INSERT INTO public.customers (name, email, phone, address, city, tax_id, notes, is_demo)
    VALUES ('Priya Sharma', 'priya.sharma@example.com', '+1-555-234-8910', '42 Maple Street', 'Springfield', 'CUST-101', 'Weekly family grocery shopper', true)
    RETURNING id INTO v_c1;

    INSERT INTO public.customers (name, email, phone, address, city, tax_id, notes, is_demo)
    VALUES ('Marcus Bennett', 'marcus.b@example.com', '+1-555-390-4412', '118 Oak Avenue', 'Springfield', 'CUST-102', 'Local tea stall owner buying milk & chai', true)
    RETURNING id INTO v_c2;

    INSERT INTO public.customers (name, email, phone, address, city, tax_id, notes, is_demo)
    VALUES ('Elena Alvarez', 'elena.a@example.com', '+1-555-774-1920', '905 Pinecrest Rd', 'Riverside', 'CUST-103', 'Monthly bulk grains & household buyer', true)
    RETURNING id INTO v_c3;

    INSERT INTO public.suppliers (name, contact_person, email, phone, address, city, payment_terms, is_demo)
    VALUES ('Annapurna Grain & Staples Wholesale', 'Rohan Patel', 'orders@annapurnawholesale.example', '+1-800-555-1201', '700 Mandi Road', 'Metro Park', 'Net 30', true)
    RETURNING id INTO v_s1;

    INSERT INTO public.suppliers (name, contact_person, email, phone, address, city, payment_terms, is_demo)
    VALUES ('DailyFresh Dairy & Beverages Co.', 'Hannah Brooks', 'supply@dailyfresh.example', '+1-800-555-3349', '88 Cold Chain Way', 'Riverside', 'Net 15', true)
    RETURNING id INTO v_s2;

    INSERT INTO public.suppliers (name, contact_person, email, phone, address, city, payment_terms, is_demo)
    VALUES ('CityMart Snacks & Home Needs', 'David Kim', 'sales@citymartsupply.example', '+1-800-555-8820', '210 Commerce Cir', 'Springfield', 'Net 30', true)
    RETURNING id INTO v_s3;

    -- D. Purchases & Purchase_Items (automatically increments inventory stock via triggers)
    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1001', v_s1, now() - interval '42 days', 744.80, 0, 0, 0, 744.80, 'bank_transfer', 'received', 'Opening groceries & staples restock', true)
    RETURNING id INTO v_po1;

    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po1, v_p_rice, 45, 9.20, 414.00),
        (v_po1, v_p_dal, 30, 2.30, 69.00),
        (v_po1, v_p_oil, 20, 3.40, 68.00),
        (v_po1, v_p_atta, 38, 5.10, 193.80);

    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1002', v_s2, now() - interval '25 days', 278.10, 0, 0, 0, 278.10, 'card', 'received', 'Opening dairy & beverages restock', true)
    RETURNING id INTO v_po2;

    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po2, v_p_coffee, 28, 4.20, 117.60),
        (v_po2, v_p_chai, 25, 3.80, 95.00),
        (v_po2, v_p_milk, 40, 0.85, 34.00),
        (v_po2, v_p_curd, 30, 1.05, 31.50);

    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1003', v_s3, now() - interval '14 days', 372.00, 0, 0, 0, 372.00, 'upi', 'received', 'Opening snacks & household restock', true)
    RETURNING id INTO v_po3;

    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po3, v_p_chana, 36, 1.30, 46.80),
        (v_po3, v_p_biscuits, 50, 0.65, 32.50),
        (v_po3, v_p_eggs, 24, 2.50, 60.00),
        (v_po3, v_p_dish, 42, 1.10, 46.20),
        (v_po3, v_p_soap, 22, 2.75, 60.50),
        (v_po3, v_p_detergent, 35, 3.60, 126.00);

    -- E. Historical Sales across 7 Distinct Days (ending stock matches Healthy/Low/Out-of-Stock targets)
    -- Sale 1 (-35 days)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2001', v_c1, now() - interval '35 days', 104.60, 0, 0, 0, 104.60, 70.50, 'cash', 'paid', 'Family weekly basket', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 2, 12.50, 9.20, 25.00),
        (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60),
        (v_inv_id, v_p_oil, 3, 4.80, 3.40, 14.40),
        (v_inv_id, v_p_chai, 4, 5.90, 3.80, 23.60),
        (v_inv_id, v_p_chana, 3, 2.20, 1.30, 6.60),
        (v_inv_id, v_p_biscuits, 4, 1.10, 0.65, 4.40),
        (v_inv_id, v_p_soap, 4, 4.25, 2.75, 17.00);

    -- Sale 2 (-18 days)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2002', v_c2, now() - interval '18 days', 89.00, 0, 0, 0, 89.00, 60.00, 'card', 'paid', 'Morning tea stall restock', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 5, 3.40, 2.30, 17.00),
        (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 2, 6.50, 4.20, 13.00),
        (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_curd, 6, 1.60, 1.05, 9.60),
        (v_inv_id, v_p_biscuits, 4, 1.10, 0.65, 4.40),
        (v_inv_id, v_p_detergent, 3, 5.40, 3.60, 16.20);

    -- Sale 3 (-6 days)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2003', v_c3, now() - interval '6 days', 161.50, 0, 0, 0, 161.50, 109.50, 'upi', 'paid', 'Home kitchen & snacks refill', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50),
        (v_inv_id, v_p_oil, 5, 4.80, 3.40, 24.00),
        (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50),
        (v_inv_id, v_p_curd, 8, 1.60, 1.05, 12.80),
        (v_inv_id, v_p_chana, 4, 2.20, 1.30, 8.80),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_dish, 3, 1.80, 1.10, 5.40),
        (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50);

    -- Sale 4 (-4 days)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2004', v_c2, now() - interval '4 days', 125.80, 0, 0, 0, 125.80, 84.95, 'card', 'paid', 'Mid-week dairy & staples billing', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 6, 3.40, 2.30, 20.40),
        (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 3, 6.50, 4.20, 19.50),
        (v_inv_id, v_p_milk, 8, 1.20, 0.85, 9.60),
        (v_inv_id, v_p_curd, 6, 1.60, 1.05, 9.60),
        (v_inv_id, v_p_biscuits, 5, 1.10, 0.65, 5.50),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    -- Sale 5 (-2 days)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2005', v_c1, now() - interval '2 days', 142.30, 0, 0, 0, 142.30, 96.90, 'cash', 'paid', 'Pantry & home care order', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50),
        (v_inv_id, v_p_oil, 6, 4.80, 3.40, 28.80),
        (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50),
        (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_chana, 3, 2.20, 1.30, 6.60),
        (v_inv_id, v_p_dish, 4, 1.80, 1.10, 7.20),
        (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50);

    -- Sale 6 (-1 day)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2006', v_c2, now() - interval '1 day', 108.40, 0, 0, 0, 108.40, 73.45, 'upi', 'paid', 'Daily milk & breakfast billing', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60),
        (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 2, 6.50, 4.20, 13.00),
        (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_curd, 5, 1.60, 1.05, 8.00),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_dish, 3, 1.80, 1.10, 5.40),
        (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    -- Sale 7 (today)
    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2007', v_c3, now(), 252.30, 0, 0, 0, 252.30, 170.70, 'card', 'paid', 'Weekend neighborhood bulk order', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50),
        (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60),
        (v_inv_id, v_p_oil, 6, 4.80, 3.40, 28.80),
        (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 3, 6.50, 4.20, 19.50),
        (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50),
        (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_curd, 5, 1.60, 1.05, 8.00),
        (v_inv_id, v_p_chana, 4, 2.20, 1.30, 8.80),
        (v_inv_id, v_p_biscuits, 5, 1.10, 0.65, 5.50),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_dish, 4, 1.80, 1.10, 7.20),
        (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50),
        (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    -- Tag auto-generated inventory_transactions for these demo products
    UPDATE public.inventory_transactions
    SET is_demo = true
    WHERE product_id IN (
        v_p_rice, v_p_dal, v_p_oil, v_p_atta, v_p_coffee, v_p_chai, v_p_milk,
        v_p_curd, v_p_chana, v_p_biscuits, v_p_eggs, v_p_dish, v_p_soap, v_p_detergent
    );

    RETURN json_build_object(
        'success', true,
        'already_seeded', false,
        'message', 'Everyday local shop showcase data loaded across all modules.',
        'counts', json_build_object(
            'categories', 4,
            'products', 14,
            'customers', 3,
            'suppliers', 3,
            'purchases', 3,
            'sales', 7
        )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. RPC: Safely Clear ONLY `is_demo = true` Showcase Records (Preserves genuine user rows!)
CREATE OR REPLACE FUNCTION public.clear_showcase_demo_data()
RETURNS JSON AS $$
DECLARE
    v_deleted_products INTEGER := 0;
BEGIN
    DELETE FROM public.sale_items
    WHERE sale_id IN (SELECT id FROM public.sales WHERE is_demo = true);

    DELETE FROM public.sales WHERE is_demo = true;

    DELETE FROM public.purchase_items
    WHERE purchase_id IN (SELECT id FROM public.purchases WHERE is_demo = true);

    DELETE FROM public.purchases WHERE is_demo = true;

    DELETE FROM public.customers WHERE is_demo = true;
    DELETE FROM public.suppliers WHERE is_demo = true;

    DELETE FROM public.inventory_transactions
    WHERE is_demo = true
       OR product_id IN (SELECT id FROM public.products WHERE is_demo = true);

    DELETE FROM public.inventory
    WHERE is_demo = true
       OR product_id IN (SELECT id FROM public.products WHERE is_demo = true);

    WITH deleted_prods AS (
        DELETE FROM public.products WHERE is_demo = true RETURNING id
    )
    SELECT COUNT(*) INTO v_deleted_products FROM deleted_prods;

    -- Only delete demo categories that have no genuine user products referencing them
    DELETE FROM public.categories c
    WHERE c.is_demo = true
      AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = c.id);

    RETURN json_build_object(
        'success', true,
        'message', 'Showcase demo records cleared cleanly without touching genuine user data.',
        'deleted_products', v_deleted_products
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.seed_showcase_demo_data() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.clear_showcase_demo_data() TO authenticated, service_role;
