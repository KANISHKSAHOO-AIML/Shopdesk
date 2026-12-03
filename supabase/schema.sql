-- ==============================================================================
-- DIGITAL INVENTORY & SALES MANAGEMENT SYSTEM
-- Supabase PostgreSQL Database Schema
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. TABLES
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- PROFILES TABLE (Extends Supabase auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    phone TEXT,
    full_name TEXT,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- CATEGORIES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT, -- 3D UI icon identifier / icon name
    color TEXT DEFAULT '#3B82F6', -- Hex color for 3D visualization / UI badge
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- PRODUCTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    description TEXT,
    category_id INTEGER REFERENCES public.categories(id) ON DELETE SET NULL,
    price DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
    cost_price DECIMAL(10,2) DEFAULT 0.00 CHECK (cost_price >= 0),
    image_url TEXT,
    barcode TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- INVENTORY TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    low_stock_threshold INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_threshold >= 0),
    reorder_point INTEGER NOT NULL DEFAULT 5 CHECK (reorder_point >= 0),
    warehouse_location TEXT,
    last_restocked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- INVENTORY_TRANSACTIONS TABLE (Audit Log)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_transactions (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('in', 'out', 'adjustment')),
    quantity_change INTEGER NOT NULL,
    previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
    new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
    reason TEXT,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- CUSTOMERS TABLE (Module 5: Customer Relationship Directory)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT,
    city TEXT,
    tax_id TEXT,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- SUPPLIERS TABLE (Module 5: Supplier & Vendor Directory)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.suppliers (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    contact_person TEXT,
    email TEXT,
    phone TEXT,
    address TEXT,
    city TEXT,
    tax_id TEXT,
    payment_terms TEXT DEFAULT 'Net 30',
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- PURCHASES TABLE (Module 4: Inbound Purchase Orders)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
    id SERIAL PRIMARY KEY,
    purchase_number TEXT UNIQUE NOT NULL,
    supplier_id INTEGER REFERENCES public.suppliers(id) ON DELETE SET NULL,
    purchase_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0),
    tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0),
    tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    payment_method TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'credit')),
    status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'pending', 'cancelled')),
    notes TEXT,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- PURCHASE_ITEMS TABLE (Module 4: Purchase Line Items -> Purchases & Products)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchase_items (
    id SERIAL PRIMARY KEY,
    purchase_id INTEGER NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_cost DECIMAL(10,2) NOT NULL CHECK (unit_cost >= 0),
    total_cost DECIMAL(10,2) NOT NULL CHECK (total_cost >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- SALES TABLE (Module 4: Outbound POS Invoices & Billing)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales (
    id SERIAL PRIMARY KEY,
    invoice_number TEXT UNIQUE NOT NULL,
    customer_id INTEGER REFERENCES public.customers(id) ON DELETE SET NULL,
    sale_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0),
    tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0),
    tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    total_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_cost >= 0),
    payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'credit')),
    payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'partial', 'pending')),
    notes TEXT,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- SALE_ITEMS TABLE (Module 4: Sale Line Items -> Sales & Products)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sale_items (
    id SERIAL PRIMARY KEY,
    sale_id INTEGER NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
    unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (unit_cost >= 0),
    total_price DECIMAL(10,2) NOT NULL CHECK (total_price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==============================================================================
-- 3. INDEXES FOR PERFORMANCE
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products(sku);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_inventory_product_id ON public.inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_quantity ON public.inventory(quantity);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_product_id ON public.inventory_transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_created_at ON public.inventory_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_performed_by ON public.inventory_transactions(performed_by);
CREATE INDEX IF NOT EXISTS idx_sale_items_product_id ON public.sale_items(product_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON public.sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_product_id ON public.purchase_items(product_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase_id ON public.purchase_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON public.customers(name);
CREATE INDEX IF NOT EXISTS idx_suppliers_name ON public.suppliers(name);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier_id ON public.purchases(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON public.purchases(purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON public.sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON public.sales(sale_date DESC);

-- ==============================================================================
-- 4. VIEWS
-- ==============================================================================

-- View: inventory_with_products (Dashboard and complete catalogue view)
CREATE OR REPLACE VIEW public.inventory_with_products AS
SELECT
    i.id AS inventory_id,
    p.id AS product_id,
    p.name AS product_name,
    p.sku,
    p.description AS product_description,
    p.price,
    p.cost_price,
    p.image_url,
    p.barcode,
    p.is_active,
    c.id AS category_id,
    c.name AS category_name,
    c.color AS category_color,
    c.icon AS category_icon,
    i.quantity,
    i.low_stock_threshold,
    i.reorder_point,
    i.warehouse_location,
    i.last_restocked_at,
    (i.quantity * p.price) AS total_retail_value,
    (i.quantity * COALESCE(p.cost_price, 0)) AS total_cost_value,
    CASE
        WHEN i.quantity = 0 THEN 'out_of_stock'
        WHEN i.quantity <= i.low_stock_threshold THEN 'low_stock'
        ELSE 'in_stock'
    END AS stock_status,
    i.updated_at AS inventory_updated_at,
    p.updated_at AS product_updated_at
FROM public.inventory i
JOIN public.products p ON i.product_id = p.id
LEFT JOIN public.categories c ON p.category_id = c.id;

-- View: low_stock_alerts (Products at or below low stock threshold)
CREATE OR REPLACE VIEW public.low_stock_alerts AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    p.sku,
    c.name AS category_name,
    i.quantity,
    i.low_stock_threshold,
    i.reorder_point,
    i.warehouse_location,
    (i.low_stock_threshold - i.quantity) AS units_below_threshold,
    i.last_restocked_at
FROM public.inventory i
JOIN public.products p ON i.product_id = p.id
LEFT JOIN public.categories c ON p.category_id = c.id
WHERE i.quantity <= i.low_stock_threshold AND i.quantity > 0 AND p.is_active = true;

-- View: out_of_stock_alerts (Products with zero quantity)
CREATE OR REPLACE VIEW public.out_of_stock_alerts AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    p.sku,
    c.name AS category_name,
    i.quantity,
    i.low_stock_threshold,
    i.reorder_point,
    i.warehouse_location,
    i.last_restocked_at
FROM public.inventory i
JOIN public.products p ON i.product_id = p.id
LEFT JOIN public.categories c ON p.category_id = c.id
WHERE i.quantity = 0 AND p.is_active = true;

-- View: sales_detailed_view (Module 4 & 5: Sales with Customer & Profit Metrics)
CREATE OR REPLACE VIEW public.sales_detailed_view AS
SELECT
    s.id,
    s.invoice_number,
    s.customer_id,
    COALESCE(c.name, 'Walk-in Customer') AS customer_name,
    c.email AS customer_email,
    c.phone AS customer_phone,
    s.sale_date,
    s.subtotal,
    s.tax_rate,
    s.tax_amount,
    s.discount_amount,
    s.total_amount,
    s.total_cost,
    (s.total_amount - s.total_cost) AS profit,
    s.payment_method,
    s.payment_status,
    s.notes,
    s.performed_by,
    COALESCE(pr.full_name, pr.email, 'System') AS operator_name,
    s.created_at
FROM public.sales s
LEFT JOIN public.customers c ON s.customer_id = c.id
LEFT JOIN public.profiles pr ON s.performed_by = pr.id;

-- View: purchases_detailed_view (Module 4 & 5: Purchases with Supplier Details)
CREATE OR REPLACE VIEW public.purchases_detailed_view AS
SELECT
    pu.id,
    pu.purchase_number,
    pu.supplier_id,
    COALESCE(su.name, 'Direct Supplier') AS supplier_name,
    su.email AS supplier_email,
    su.phone AS supplier_phone,
    pu.purchase_date,
    pu.subtotal,
    pu.tax_rate,
    pu.tax_amount,
    pu.discount_amount,
    pu.total_amount,
    pu.payment_method,
    pu.status,
    pu.notes,
    pu.performed_by,
    COALESCE(pr.full_name, pr.email, 'System') AS operator_name,
    pu.created_at
FROM public.purchases pu
LEFT JOIN public.suppliers su ON pu.supplier_id = su.id
LEFT JOIN public.profiles pr ON pu.performed_by = pr.id;

-- ==============================================================================
-- 5. FUNCTIONS & TRIGGERS
-- ==============================================================================

-- Helper Function: Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Trigger Function: Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update_updated_at triggers
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_categories_updated_at ON public.categories;
CREATE TRIGGER trigger_categories_updated_at
    BEFORE UPDATE ON public.categories
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_products_updated_at ON public.products;
CREATE TRIGGER trigger_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_inventory_updated_at ON public.inventory;
CREATE TRIGGER trigger_inventory_updated_at
    BEFORE UPDATE ON public.inventory
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_customers_updated_at ON public.customers;
CREATE TRIGGER trigger_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_suppliers_updated_at ON public.suppliers;
CREATE TRIGGER trigger_suppliers_updated_at
    BEFORE UPDATE ON public.suppliers
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_purchases_updated_at ON public.purchases;
CREATE TRIGGER trigger_purchases_updated_at
    BEFORE UPDATE ON public.purchases
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trigger_sales_updated_at ON public.sales;
CREATE TRIGGER trigger_sales_updated_at
    BEFORE UPDATE ON public.sales
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Trigger Function: Auto-create profile on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_role TEXT := 'staff';
    v_user_count INTEGER;
BEGIN
    -- Determine role: If first user in system, automatically grant admin
    SELECT COUNT(*) INTO v_user_count FROM public.profiles;
    IF v_user_count = 0 THEN
        v_role := 'admin';
    ELSE
        -- Otherwise read from metadata if provided, fallback to staff
        v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'staff');
        IF v_role NOT IN ('admin', 'staff') THEN
            v_role := 'staff';
        END IF;
    END IF;

    INSERT INTO public.profiles (id, email, phone, full_name, role, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        NEW.phone,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            CASE 
                WHEN NEW.email IS NOT NULL AND NEW.email <> '' THEN split_part(NEW.email, '@', 1)
                WHEN NEW.phone IS NOT NULL AND NEW.phone <> '' THEN NEW.phone
                ELSE 'Operator'
            END
        ),
        v_role,
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NULL)
    )
    ON CONFLICT (id) DO UPDATE SET
        email = COALESCE(EXCLUDED.email, public.profiles.email),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        full_name = CASE WHEN EXCLUDED.full_name IS NOT NULL AND EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
        updated_at = now();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind handle_new_user trigger to auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Atomic Function: Update inventory and log transaction
CREATE OR REPLACE FUNCTION public.update_inventory(
    p_product_id INTEGER,
    p_quantity_change INTEGER,
    p_transaction_type TEXT,
    p_reason TEXT DEFAULT NULL,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_current_quantity INTEGER;
    v_new_quantity INTEGER;
    v_actual_change INTEGER;
    v_inventory_id INTEGER;
    v_transaction_id INTEGER;
    v_result JSON;
BEGIN
    -- Validate transaction type
    IF p_transaction_type NOT IN ('in', 'out', 'adjustment') THEN
        RAISE EXCEPTION 'Invalid transaction type: %. Must be in, out, or adjustment.', p_transaction_type;
    END IF;

    -- Lock the inventory record for update
    SELECT id, quantity INTO v_inventory_id, v_current_quantity
    FROM public.inventory
    WHERE product_id = p_product_id
    FOR UPDATE;

    -- If no inventory record exists yet, create one
    IF NOT FOUND THEN
        INSERT INTO public.inventory (product_id, quantity, low_stock_threshold, reorder_point)
        VALUES (p_product_id, 0, 10, 5)
        RETURNING id, quantity INTO v_inventory_id, v_current_quantity;
    END IF;

    -- Calculate new quantity based on transaction type
    IF p_transaction_type = 'in' THEN
        v_actual_change := ABS(p_quantity_change);
        v_new_quantity := v_current_quantity + v_actual_change;
    ELSIF p_transaction_type = 'out' THEN
        v_actual_change := -ABS(p_quantity_change);
        v_new_quantity := v_current_quantity - ABS(p_quantity_change);
    ELSIF p_transaction_type = 'adjustment' THEN
        -- In adjustment, p_quantity_change can be positive or negative delta
        v_actual_change := p_quantity_change;
        v_new_quantity := v_current_quantity + p_quantity_change;
    END IF;

    -- Check non-negative inventory constraint
    IF v_new_quantity < 0 THEN
        RAISE EXCEPTION 'Insufficient stock: current quantity is %, requested reduction is %',
            v_current_quantity, ABS(v_actual_change);
    END IF;

    -- Update inventory table
    UPDATE public.inventory
    SET
        quantity = v_new_quantity,
        last_restocked_at = CASE WHEN p_transaction_type = 'in' THEN now() ELSE last_restocked_at END,
        updated_at = now()
    WHERE id = v_inventory_id;

    -- Log transaction in audit log
    INSERT INTO public.inventory_transactions (
        product_id,
        transaction_type,
        quantity_change,
        previous_quantity,
        new_quantity,
        reason,
        performed_by,
        created_at
    )
    VALUES (
        p_product_id,
        p_transaction_type,
        v_actual_change,
        v_current_quantity,
        v_new_quantity,
        p_reason,
        COALESCE(p_performed_by, auth.uid()),
        now()
    )
    RETURNING id INTO v_transaction_id;

    -- Build structured response
    SELECT json_build_object(
        'product_id', p_product_id,
        'previous_quantity', v_current_quantity,
        'new_quantity', v_new_quantity,
        'quantity_change', v_actual_change,
        'transaction_id', v_transaction_id,
        'transaction_type', p_transaction_type,
        'reason', p_reason
    ) INTO v_result;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get products below low stock threshold
CREATE OR REPLACE FUNCTION public.get_low_stock_products()
RETURNS TABLE (
    product_id INTEGER,
    product_name TEXT,
    sku TEXT,
    category_name TEXT,
    quantity INTEGER,
    low_stock_threshold INTEGER,
    reorder_point INTEGER,
    warehouse_location TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id AS product_id,
        p.name AS product_name,
        p.sku,
        c.name AS category_name,
        i.quantity,
        i.low_stock_threshold,
        i.reorder_point,
        i.warehouse_location
    FROM public.inventory i
    JOIN public.products p ON i.product_id = p.id
    LEFT JOIN public.categories c ON p.category_id = c.id
    WHERE i.quantity <= i.low_stock_threshold
      AND p.is_active = true
    ORDER BY i.quantity ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Function: Get inventory statistics for dashboard
CREATE OR REPLACE FUNCTION public.get_inventory_stats()
RETURNS JSON AS $$
DECLARE
    v_total_products INTEGER := 0;
    v_total_categories INTEGER := 0;
    v_low_stock_count INTEGER := 0;
    v_out_of_stock_count INTEGER := 0;
    v_total_inventory_items INTEGER := 0;
    v_total_retail_value DECIMAL(12,2) := 0.00;
    v_total_cost_value DECIMAL(12,2) := 0.00;
    v_result JSON;
BEGIN
    -- Count products and categories
    SELECT COUNT(*) INTO v_total_products FROM public.products WHERE is_active = true;
    SELECT COUNT(*) INTO v_total_categories FROM public.categories;

    -- Stock status counts
    SELECT COUNT(*) INTO v_low_stock_count
    FROM public.inventory i
    JOIN public.products p ON i.product_id = p.id
    WHERE i.quantity <= i.low_stock_threshold AND i.quantity > 0 AND p.is_active = true;

    SELECT COUNT(*) INTO v_out_of_stock_count
    FROM public.inventory i
    JOIN public.products p ON i.product_id = p.id
    WHERE i.quantity = 0 AND p.is_active = true;

    -- Quantities and financial valuations
    SELECT
        COALESCE(SUM(i.quantity), 0),
        COALESCE(SUM(i.quantity * p.price), 0.00),
        COALESCE(SUM(i.quantity * COALESCE(p.cost_price, 0)), 0.00)
    INTO
        v_total_inventory_items,
        v_total_retail_value,
        v_total_cost_value
    FROM public.inventory i
    JOIN public.products p ON i.product_id = p.id
    WHERE p.is_active = true;

    v_result := json_build_object(
        'total_products', v_total_products,
        'total_categories', v_total_categories,
        'low_stock_count', v_low_stock_count,
        'out_of_stock_count', v_out_of_stock_count,
        'total_inventory_items', v_total_inventory_items,
        'total_retail_value', v_total_retail_value,
        'total_cost_value', v_total_cost_value
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Trigger Function: Auto-increment stock on Purchase Item insert
CREATE OR REPLACE FUNCTION public.handle_purchase_item_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_purchase_status TEXT;
    v_purchase_number TEXT;
    v_performed_by UUID;
BEGIN
    SELECT status, purchase_number, performed_by
    INTO v_purchase_status, v_purchase_number, v_performed_by
    FROM public.purchases WHERE id = NEW.purchase_id;

    IF COALESCE(v_purchase_status, 'received') = 'received' THEN
        PERFORM public.update_inventory(
            NEW.product_id,
            NEW.quantity,
            'in',
            'Purchase Order ' || COALESCE(v_purchase_number, '#' || NEW.purchase_id::TEXT),
            v_performed_by
        );

        IF NEW.unit_cost > 0 THEN
            UPDATE public.products
            SET cost_price = NEW.unit_cost, updated_at = now()
            WHERE id = NEW.product_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_purchase_item_stock_in ON public.purchase_items;
CREATE TRIGGER trg_purchase_item_stock_in
    AFTER INSERT ON public.purchase_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_purchase_item_insert();

-- Trigger Function: Validate & auto-decrement stock on Sale Item insert
CREATE OR REPLACE FUNCTION public.handle_sale_item_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_invoice_number TEXT;
    v_performed_by UUID;
BEGIN
    SELECT invoice_number, performed_by
    INTO v_invoice_number, v_performed_by
    FROM public.sales WHERE id = NEW.sale_id;

    PERFORM public.update_inventory(
        NEW.product_id,
        NEW.quantity,
        'out',
        'POS Sale Invoice ' || COALESCE(v_invoice_number, '#' || NEW.sale_id::TEXT),
        v_performed_by
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sale_item_stock_out ON public.sale_items;
CREATE TRIGGER trg_sale_item_stock_out
    AFTER INSERT ON public.sale_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_sale_item_insert();

-- Atomic RPC: Record Purchase Transaction
CREATE OR REPLACE FUNCTION public.record_purchase_transaction(
    p_supplier_id INTEGER DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::jsonb,
    p_tax_rate DECIMAL DEFAULT 0,
    p_discount_amount DECIMAL DEFAULT 0,
    p_payment_method TEXT DEFAULT 'bank_transfer',
    p_notes TEXT DEFAULT NULL,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_purchase_id INTEGER;
    v_purchase_number TEXT;
    v_subtotal DECIMAL(12,2) := 0;
    v_tax_amount DECIMAL(12,2) := 0;
    v_total_amount DECIMAL(12,2) := 0;
    v_item JSONB;
    v_prod_id INTEGER;
    v_qty INTEGER;
    v_unit_cost DECIMAL(10,2);
BEGIN
    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'At least one purchase item is required.';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
        v_unit_cost := COALESCE((v_item->>'unit_cost')::DECIMAL(10,2), 0);
        IF v_qty <= 0 THEN RAISE EXCEPTION 'Item quantity must be greater than zero.'; END IF;
        v_subtotal := v_subtotal + (v_qty * v_unit_cost);
    END LOOP;

    v_tax_amount := ROUND(GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0)) * (COALESCE(p_tax_rate, 0) / 100.0), 2);
    v_total_amount := GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0) + v_tax_amount);
    v_purchase_number := 'PO-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text), 1, 4));

    INSERT INTO public.purchases (
        purchase_number, supplier_id, subtotal, tax_rate, tax_amount,
        discount_amount, total_amount, payment_method, status, notes, performed_by
    ) VALUES (
        v_purchase_number, p_supplier_id, v_subtotal, COALESCE(p_tax_rate, 0),
        v_tax_amount, COALESCE(p_discount_amount, 0), v_total_amount,
        COALESCE(p_payment_method, 'bank_transfer'), 'received', p_notes, COALESCE(p_performed_by, auth.uid())
    ) RETURNING id INTO v_purchase_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_prod_id := (v_item->>'product_id')::INTEGER;
        v_qty := (v_item->>'quantity')::INTEGER;
        v_unit_cost := COALESCE((v_item->>'unit_cost')::DECIMAL(10,2), 0);
        INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost)
        VALUES (v_purchase_id, v_prod_id, v_qty, v_unit_cost, ROUND(v_qty * v_unit_cost, 2));
    END LOOP;

    RETURN json_build_object(
        'success', true, 'purchase_id', v_purchase_id,
        'purchase_number', v_purchase_number, 'total_amount', v_total_amount
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic RPC: Record Sale Transaction & Surface Stock Alerts
CREATE OR REPLACE FUNCTION public.record_sale_transaction(
    p_customer_id INTEGER DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::jsonb,
    p_tax_rate DECIMAL DEFAULT 0,
    p_discount_amount DECIMAL DEFAULT 0,
    p_payment_method TEXT DEFAULT 'cash',
    p_payment_status TEXT DEFAULT 'paid',
    p_notes TEXT DEFAULT NULL,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_sale_id INTEGER;
    v_invoice_number TEXT;
    v_subtotal DECIMAL(12,2) := 0;
    v_total_cost DECIMAL(12,2) := 0;
    v_tax_amount DECIMAL(12,2) := 0;
    v_total_amount DECIMAL(12,2) := 0;
    v_item JSONB;
    v_prod_id INTEGER;
    v_qty INTEGER;
    v_unit_price DECIMAL(10,2);
    v_prod_cost DECIMAL(10,2);
    v_alerts JSON;
    v_product_ids INTEGER[] := '{}';
BEGIN
    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Cannot generate invoice with empty cart.';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_prod_id := (v_item->>'product_id')::INTEGER;
        v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
        IF v_qty <= 0 THEN RAISE EXCEPTION 'Sale item quantity must be positive.'; END IF;

        SELECT price, COALESCE(cost_price, 0) INTO v_unit_price, v_prod_cost
        FROM public.products WHERE id = v_prod_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Product ID % not found.', v_prod_id; END IF;

        IF (v_item ? 'unit_price') AND (v_item->>'unit_price') IS NOT NULL THEN
            v_unit_price := (v_item->>'unit_price')::DECIMAL(10,2);
        END IF;

        v_subtotal := v_subtotal + (v_qty * v_unit_price);
        v_total_cost := v_total_cost + (v_qty * v_prod_cost);
        v_product_ids := array_append(v_product_ids, v_prod_id);
    END LOOP;

    v_tax_amount := ROUND(GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0)) * (COALESCE(p_tax_rate, 0) / 100.0), 2);
    v_total_amount := GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0) + v_tax_amount);
    v_invoice_number := 'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text), 1, 4));

    INSERT INTO public.sales (
        invoice_number, customer_id, subtotal, tax_rate, tax_amount,
        discount_amount, total_amount, total_cost, payment_method, payment_status,
        notes, performed_by
    ) VALUES (
        v_invoice_number, p_customer_id, v_subtotal, COALESCE(p_tax_rate, 0),
        v_tax_amount, COALESCE(p_discount_amount, 0), v_total_amount, v_total_cost,
        COALESCE(p_payment_method, 'cash'), COALESCE(p_payment_status, 'paid'),
        p_notes, COALESCE(p_performed_by, auth.uid())
    ) RETURNING id INTO v_sale_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_prod_id := (v_item->>'product_id')::INTEGER;
        v_qty := (v_item->>'quantity')::INTEGER;
        SELECT price, COALESCE(cost_price, 0) INTO v_unit_price, v_prod_cost
        FROM public.products WHERE id = v_prod_id;
        IF (v_item ? 'unit_price') AND (v_item->>'unit_price') IS NOT NULL THEN
            v_unit_price := (v_item->>'unit_price')::DECIMAL(10,2);
        END IF;
        INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price)
        VALUES (v_sale_id, v_prod_id, v_qty, v_unit_price, v_prod_cost, ROUND(v_qty * v_unit_price, 2));
    END LOOP;

    SELECT COALESCE(json_agg(json_build_object(
        'product_id', p.id, 'product_name', p.name, 'sku', p.sku,
        'quantity', i.quantity, 'low_stock_threshold', i.low_stock_threshold,
        'severity', CASE WHEN i.quantity = 0 THEN 'critical' ELSE 'warning' END
    )), '[]'::json) INTO v_alerts
    FROM public.inventory i
    JOIN public.products p ON p.id = i.product_id
    WHERE i.product_id = ANY(v_product_ids) AND i.quantity <= i.low_stock_threshold;

    RETURN json_build_object(
        'success', true, 'sale_id', v_sale_id, 'invoice_number', v_invoice_number,
        'total_amount', v_total_amount, 'total_cost', v_total_cost,
        'profit', v_total_amount - v_total_cost, 'alerts', v_alerts
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- PROFILES POLICIES
-- - Read: All authenticated users can read all profiles
-- - Update: Admins can update any profile (including role); Users can update own non-role fields
-- - Insert: Handled by trigger, or users can insert own profile
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read all profiles" ON public.profiles;
CREATE POLICY "Authenticated users can read all profiles"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can update their own non-role fields" ON public.profiles;
CREATE POLICY "Users can update their own non-role fields"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id AND NOT public.is_admin())
    WITH CHECK (
        auth.uid() = id
        AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    );

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- CATEGORIES POLICIES
-- - Read: All authenticated users can read
-- - Insert/Update/Delete: Admins only
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read categories" ON public.categories;
CREATE POLICY "Authenticated users can read categories"
    ON public.categories FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins can insert categories" ON public.categories;
CREATE POLICY "Admins can insert categories"
    ON public.categories FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update categories" ON public.categories;
CREATE POLICY "Admins can update categories"
    ON public.categories FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete categories" ON public.categories;
CREATE POLICY "Admins can delete categories"
    ON public.categories FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- PRODUCTS POLICIES
-- - Read: All authenticated users can read
-- - Insert/Update/Delete: Admins only
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read products" ON public.products;
CREATE POLICY "Authenticated users can read products"
    ON public.products FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
CREATE POLICY "Admins can insert products"
    ON public.products FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update products" ON public.products;
CREATE POLICY "Admins can update products"
    ON public.products FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
CREATE POLICY "Admins can delete products"
    ON public.products FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- INVENTORY POLICIES
-- - Read: All authenticated users can read
-- - Insert/Delete: Admins only
-- - Update: Admins full update; Staff can update quantity
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read inventory" ON public.inventory;
CREATE POLICY "Authenticated users can read inventory"
    ON public.inventory FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Admins can insert inventory" ON public.inventory;
CREATE POLICY "Admins can insert inventory"
    ON public.inventory FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update full inventory" ON public.inventory;
CREATE POLICY "Admins can update full inventory"
    ON public.inventory FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Staff can update inventory quantity" ON public.inventory;
CREATE POLICY "Staff can update inventory quantity"
    ON public.inventory FOR UPDATE
    TO authenticated
    USING (NOT public.is_admin())
    WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can delete inventory" ON public.inventory;
CREATE POLICY "Admins can delete inventory"
    ON public.inventory FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- INVENTORY_TRANSACTIONS POLICIES
-- - Read: All authenticated users can read
-- - Insert: All authenticated users can insert (for audit logging)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read inventory transactions" ON public.inventory_transactions;
CREATE POLICY "Authenticated users can read inventory transactions"
    ON public.inventory_transactions FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert inventory transactions" ON public.inventory_transactions;
CREATE POLICY "Authenticated users can insert inventory transactions"
    ON public.inventory_transactions FOR INSERT
    TO authenticated
    WITH CHECK (auth.role() = 'authenticated');

-- ------------------------------------------------------------------------------
-- CUSTOMERS & SUPPLIERS POLICIES (Module 5)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read customers" ON public.customers;
CREATE POLICY "Authenticated users can read customers"
    ON public.customers FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert customers" ON public.customers;
CREATE POLICY "Authenticated users can insert customers"
    ON public.customers FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can update customers" ON public.customers;
CREATE POLICY "Authenticated users can update customers"
    ON public.customers FOR UPDATE TO authenticated USING (true) WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can delete customers" ON public.customers;
CREATE POLICY "Admins can delete customers"
    ON public.customers FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can read suppliers" ON public.suppliers;
CREATE POLICY "Authenticated users can read suppliers"
    ON public.suppliers FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert suppliers" ON public.suppliers;
CREATE POLICY "Authenticated users can insert suppliers"
    ON public.suppliers FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can update suppliers" ON public.suppliers;
CREATE POLICY "Authenticated users can update suppliers"
    ON public.suppliers FOR UPDATE TO authenticated USING (true) WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can delete suppliers" ON public.suppliers;
CREATE POLICY "Admins can delete suppliers"
    ON public.suppliers FOR DELETE TO authenticated USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- PURCHASES, PURCHASE_ITEMS, SALES & SALE_ITEMS POLICIES (Module 4)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read purchases" ON public.purchases;
CREATE POLICY "Authenticated users can read purchases"
    ON public.purchases FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert purchases" ON public.purchases;
CREATE POLICY "Authenticated users can insert purchases"
    ON public.purchases FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can update purchases" ON public.purchases;
CREATE POLICY "Admins can update purchases"
    ON public.purchases FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete purchases" ON public.purchases;
CREATE POLICY "Admins can delete purchases"
    ON public.purchases FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can read purchase items" ON public.purchase_items;
CREATE POLICY "Authenticated users can read purchase items"
    ON public.purchase_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert purchase items" ON public.purchase_items;
CREATE POLICY "Authenticated users can insert purchase items"
    ON public.purchase_items FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can read sales" ON public.sales;
CREATE POLICY "Authenticated users can read sales"
    ON public.sales FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert sales" ON public.sales;
CREATE POLICY "Authenticated users can insert sales"
    ON public.sales FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admins can update sales" ON public.sales;
CREATE POLICY "Admins can update sales"
    ON public.sales FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete sales" ON public.sales;
CREATE POLICY "Admins can delete sales"
    ON public.sales FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can read sale items" ON public.sale_items;
CREATE POLICY "Authenticated users can read sale items"
    ON public.sale_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
CREATE POLICY "Authenticated users can insert sale items"
    ON public.sale_items FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated');

-- ==============================================================================
-- 7. ENABLE REALTIME
-- ==============================================================================
DO $$
DECLARE
    v_table TEXT;
    v_tables TEXT[] := ARRAY[
        'categories',
        'products',
        'inventory',
        'inventory_transactions',
        'customers',
        'suppliers',
        'purchases',
        'purchase_items',
        'sales',
        'sale_items'
    ];
BEGIN
    FOREACH v_table IN ARRAY v_tables LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
        END IF;
    END LOOP;
EXCEPTION WHEN OTHERS THEN
    -- Fallback for environments where publication isn't initialized yet
    RAISE NOTICE 'Notice: supabase_realtime publication modification skipped or handled by provider.';
END $$;

-- ==============================================================================
-- 8. ZERO PRE-INITIALIZED DATA (Clean Slate)
-- ==============================================================================
-- Strict Data Constraint: All central tables (categories, products, inventory,
-- customers, suppliers, purchases, purchase_items, sales, sale_items) start
-- completely empty. Zero hardcoded, sample, or mock rows are seeded.
-- Every record is created exclusively by authenticated users via the UI.
-- ==============================================================================


-- ==============================================================================
-- 9. OPT-IN SHOWCASE / DEMO DATA SEED & RESET (USER-TRIGGERED ONLY)
-- ==============================================================================
-- Adds `is_demo` tracking flag and RPC functions `seed_showcase_demo_data()`
-- and `clear_showcase_demo_data()`. Zero rows are inserted automatically!
-- ==============================================================================
DO $$
DECLARE
    v_tbl TEXT;
    v_tables TEXT[] := ARRAY[
        'categories', 'products', 'inventory', 'inventory_transactions',
        'customers', 'suppliers', 'purchases', 'sales'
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
            'success', true, 'already_seeded', true,
            'message', 'Showcase demo data is already active.',
            'products_count', v_existing
        );
    END IF;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Groceries & Staples', 'Basmati rice, pulses, cooking oils, and whole wheat flour', 'Package', '#00d4ff', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo RETURNING id INTO v_cat_groceries;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Beverages & Dairy', 'Filter coffee, masala chai leaves, fresh milk, and curd', 'Coffee', '#00ff88', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo RETURNING id INTO v_cat_bevdairy;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Snacks & Packaged Foods', 'Roasted chana mix, salted biscuits, and fresh farm eggs', 'Cookie', '#ffaa00', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo RETURNING id INTO v_cat_snacks;

    INSERT INTO public.categories (name, description, icon, color, is_demo)
    VALUES ('Household & Daily Essentials', 'Dishwash bars, bath soaps, and laundry detergent packs', 'Sparkles', '#ff006e', true)
    ON CONFLICT (name) DO UPDATE SET is_demo = public.categories.is_demo RETURNING id INTO v_cat_household;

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

    INSERT INTO public.inventory (product_id, quantity, low_stock_threshold, reorder_point, warehouse_location, is_demo)
    VALUES
        (v_p_rice, 0, 10, 5, 'Aisle 1 - Grains', true), (v_p_dal, 0, 12, 6, 'Aisle 1 - Pulses', true),
        (v_p_oil, 0, 10, 5, 'Aisle 1 - Oils', true), (v_p_atta, 0, 10, 5, 'Aisle 1 - Flour', true),
        (v_p_coffee, 0, 8, 4, 'Aisle 2 - Tea & Coffee', true), (v_p_chai, 0, 10, 5, 'Aisle 2 - Tea & Coffee', true),
        (v_p_milk, 0, 15, 8, 'Chiller Bay 1', true), (v_p_curd, 0, 12, 6, 'Chiller Bay 2', true),
        (v_p_chana, 0, 10, 5, 'Aisle 3 - Snacks', true), (v_p_biscuits, 0, 15, 8, 'Aisle 3 - Bakery', true),
        (v_p_eggs, 0, 10, 5, 'Cooler Rack 1', true), (v_p_dish, 0, 12, 6, 'Aisle 4 - Cleaning', true),
        (v_p_soap, 0, 10, 5, 'Aisle 4 - Personal Care', true), (v_p_detergent, 0, 10, 5, 'Aisle 4 - Laundry', true)
    ON CONFLICT (product_id) DO UPDATE SET
        low_stock_threshold = EXCLUDED.low_stock_threshold,
        warehouse_location = EXCLUDED.warehouse_location,
        is_demo = true;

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

    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1001', v_s1, now() - interval '42 days', 744.80, 0, 0, 0, 744.80, 'bank_transfer', 'received', 'Opening groceries & staples restock', true)
    RETURNING id INTO v_po1;
    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po1, v_p_rice, 45, 9.20, 414.00), (v_po1, v_p_dal, 30, 2.30, 69.00),
        (v_po1, v_p_oil, 20, 3.40, 68.00), (v_po1, v_p_atta, 38, 5.10, 193.80);

    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1002', v_s2, now() - interval '25 days', 278.10, 0, 0, 0, 278.10, 'card', 'received', 'Opening dairy & beverages restock', true)
    RETURNING id INTO v_po2;
    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po2, v_p_coffee, 28, 4.20, 117.60), (v_po2, v_p_chai, 25, 3.80, 95.00),
        (v_po2, v_p_milk, 40, 0.85, 34.00), (v_po2, v_p_curd, 30, 1.05, 31.50);

    INSERT INTO public.purchases (purchase_number, supplier_id, purchase_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, payment_method, status, notes, is_demo)
    VALUES ('PO-DEMO-1003', v_s3, now() - interval '14 days', 372.00, 0, 0, 0, 372.00, 'upi', 'received', 'Opening snacks & household restock', true)
    RETURNING id INTO v_po3;
    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES
        (v_po3, v_p_chana, 36, 1.30, 46.80), (v_po3, v_p_biscuits, 50, 0.65, 32.50),
        (v_po3, v_p_eggs, 24, 2.50, 60.00), (v_po3, v_p_dish, 42, 1.10, 46.20),
        (v_po3, v_p_soap, 22, 2.75, 60.50), (v_po3, v_p_detergent, 35, 3.60, 126.00);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2001', v_c1, now() - interval '35 days', 104.60, 0, 0, 0, 104.60, 70.50, 'cash', 'paid', 'Family weekly basket', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 2, 12.50, 9.20, 25.00), (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60),
        (v_inv_id, v_p_oil, 3, 4.80, 3.40, 14.40), (v_inv_id, v_p_chai, 4, 5.90, 3.80, 23.60),
        (v_inv_id, v_p_chana, 3, 2.20, 1.30, 6.60), (v_inv_id, v_p_biscuits, 4, 1.10, 0.65, 4.40),
        (v_inv_id, v_p_soap, 4, 4.25, 2.75, 17.00);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2002', v_c2, now() - interval '18 days', 89.00, 0, 0, 0, 89.00, 60.00, 'card', 'paid', 'Morning tea stall restock', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 5, 3.40, 2.30, 17.00), (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 2, 6.50, 4.20, 13.00), (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_curd, 6, 1.60, 1.05, 9.60), (v_inv_id, v_p_biscuits, 4, 1.10, 0.65, 4.40),
        (v_inv_id, v_p_detergent, 3, 5.40, 3.60, 16.20);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2003', v_c3, now() - interval '6 days', 161.50, 0, 0, 0, 161.50, 109.50, 'upi', 'paid', 'Home kitchen & snacks refill', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50), (v_inv_id, v_p_oil, 5, 4.80, 3.40, 24.00),
        (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50), (v_inv_id, v_p_curd, 8, 1.60, 1.05, 12.80),
        (v_inv_id, v_p_chana, 4, 2.20, 1.30, 8.80), (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_dish, 3, 1.80, 1.10, 5.40), (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2004', v_c2, now() - interval '4 days', 125.80, 0, 0, 0, 125.80, 84.95, 'card', 'paid', 'Mid-week dairy & staples billing', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 6, 3.40, 2.30, 20.40), (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 3, 6.50, 4.20, 19.50), (v_inv_id, v_p_milk, 8, 1.20, 0.85, 9.60),
        (v_inv_id, v_p_curd, 6, 1.60, 1.05, 9.60), (v_inv_id, v_p_biscuits, 5, 1.10, 0.65, 5.50),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00), (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2005', v_c1, now() - interval '2 days', 142.30, 0, 0, 0, 142.30, 96.90, 'cash', 'paid', 'Pantry & home care order', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50), (v_inv_id, v_p_oil, 6, 4.80, 3.40, 28.80),
        (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50), (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_chana, 3, 2.20, 1.30, 6.60), (v_inv_id, v_p_dish, 4, 1.80, 1.10, 7.20),
        (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2006', v_c2, now() - interval '1 day', 108.40, 0, 0, 0, 108.40, 73.45, 'upi', 'paid', 'Daily milk & breakfast billing', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60), (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 2, 6.50, 4.20, 13.00), (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20),
        (v_inv_id, v_p_curd, 5, 1.60, 1.05, 8.00), (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00),
        (v_inv_id, v_p_dish, 3, 1.80, 1.10, 5.40), (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    INSERT INTO public.sales (invoice_number, customer_id, sale_date, subtotal, tax_rate, tax_amount, discount_amount, total_amount, total_cost, payment_method, payment_status, notes, is_demo)
    VALUES ('INV-DEMO-2007', v_c3, now(), 252.30, 0, 0, 0, 252.30, 170.70, 'card', 'paid', 'Weekend neighborhood bulk order', true)
    RETURNING id INTO v_inv_id;
    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, unit_cost, total_price) VALUES
        (v_inv_id, v_p_rice, 3, 12.50, 9.20, 37.50), (v_inv_id, v_p_dal, 4, 3.40, 2.30, 13.60),
        (v_inv_id, v_p_oil, 6, 4.80, 3.40, 28.80), (v_inv_id, v_p_atta, 3, 7.20, 5.10, 21.60),
        (v_inv_id, v_p_coffee, 3, 6.50, 4.20, 19.50), (v_inv_id, v_p_chai, 5, 5.90, 3.80, 29.50),
        (v_inv_id, v_p_milk, 6, 1.20, 0.85, 7.20), (v_inv_id, v_p_curd, 5, 1.60, 1.05, 8.00),
        (v_inv_id, v_p_chana, 4, 2.20, 1.30, 8.80), (v_inv_id, v_p_biscuits, 5, 1.10, 0.65, 5.50),
        (v_inv_id, v_p_eggs, 5, 3.60, 2.50, 18.00), (v_inv_id, v_p_dish, 4, 1.80, 1.10, 7.20),
        (v_inv_id, v_p_soap, 6, 4.25, 2.75, 25.50), (v_inv_id, v_p_detergent, 4, 5.40, 3.60, 21.60);

    UPDATE public.inventory_transactions SET is_demo = true
    WHERE product_id IN (
        v_p_rice, v_p_dal, v_p_oil, v_p_atta, v_p_coffee, v_p_chai, v_p_milk,
        v_p_curd, v_p_chana, v_p_biscuits, v_p_eggs, v_p_dish, v_p_soap, v_p_detergent
    );

    RETURN json_build_object(
        'success', true, 'already_seeded', false,
        'message', 'Everyday local shop showcase data loaded across all modules.',
        'counts', json_build_object('categories', 4, 'products', 14, 'customers', 3, 'suppliers', 3, 'purchases', 3, 'sales', 7)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.clear_showcase_demo_data()
RETURNS JSON AS $$
DECLARE
    v_deleted_products INTEGER := 0;
BEGIN
    DELETE FROM public.sale_items WHERE sale_id IN (SELECT id FROM public.sales WHERE is_demo = true);
    DELETE FROM public.sales WHERE is_demo = true;
    DELETE FROM public.purchase_items WHERE purchase_id IN (SELECT id FROM public.purchases WHERE is_demo = true);
    DELETE FROM public.purchases WHERE is_demo = true;
    DELETE FROM public.customers WHERE is_demo = true;
    DELETE FROM public.suppliers WHERE is_demo = true;
    DELETE FROM public.inventory_transactions WHERE is_demo = true OR product_id IN (SELECT id FROM public.products WHERE is_demo = true);
    DELETE FROM public.inventory WHERE is_demo = true OR product_id IN (SELECT id FROM public.products WHERE is_demo = true);
    WITH deleted_prods AS (DELETE FROM public.products WHERE is_demo = true RETURNING id)
    SELECT COUNT(*) INTO v_deleted_products FROM deleted_prods;
    DELETE FROM public.categories c WHERE c.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = c.id);
    RETURN json_build_object('success', true, 'message', 'Showcase demo records cleared cleanly.', 'deleted_products', v_deleted_products);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.seed_showcase_demo_data() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.clear_showcase_demo_data() TO authenticated, service_role;
