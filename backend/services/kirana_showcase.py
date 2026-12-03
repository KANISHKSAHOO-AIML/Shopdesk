from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

DEMO_CATEGORIES: List[Dict[str, Any]] = [
    {
        "name": "Groceries & Staples",
        "description": "Basmati rice, pulses, cooking oils, and whole wheat flour",
        "icon": "Package",
        "color": "#00d4ff",
    },
    {
        "name": "Beverages & Dairy",
        "description": "Filter coffee, masala chai leaves, fresh milk, and curd",
        "icon": "Coffee",
        "color": "#00ff88",
    },
    {
        "name": "Snacks & Packaged Foods",
        "description": "Roasted chana mix, salted biscuits, and fresh farm eggs",
        "icon": "Cookie",
        "color": "#ffaa00",
    },
    {
        "name": "Household & Daily Essentials",
        "description": "Dishwash bars, bath soaps, and laundry detergent packs",
        "icon": "Sparkles",
        "color": "#ff006e",
    },
]

# Everyday kirana shop items (7 healthy, 4 low-stock, 3 out-of-stock ending targets)
DEMO_PRODUCTS: List[Dict[str, Any]] = [
    {
        "sku": "GRC-001", "name": "Basmati Rice (5kg)", "category": "Groceries & Staples",
        "price": 12.50, "cost_price": 9.20, "stock": 34, "threshold": 10,
        "warehouse": "Aisle 1 - Grains", "daily_rate": 2.4, "morning_bias": 0.35,
        "description": "Long-grain aged aromatic basmati rice family bag (5kg).",
    },
    {
        "sku": "GRC-002", "name": "Toor Dal (1kg)", "category": "Groceries & Staples",
        "price": 3.40, "cost_price": 2.30, "stock": 7, "threshold": 12,
        "warehouse": "Aisle 1 - Pulses", "daily_rate": 3.1, "morning_bias": 0.4,
        "description": "Unpolished farm-grade split pigeon peas 1kg pouch.",
    },
    {
        "sku": "GRC-003", "name": "Sunflower Cooking Oil (1L)", "category": "Groceries & Staples",
        "price": 4.80, "cost_price": 3.40, "stock": 0, "threshold": 10,
        "warehouse": "Aisle 1 - Oils", "daily_rate": 2.7, "morning_bias": 0.3,
        "description": "Light refined sunflower oil vitamin-enriched 1L bottle.",
    },
    {
        "sku": "GRC-004", "name": "Whole Wheat Atta (5kg)", "category": "Groceries & Staples",
        "price": 7.20, "cost_price": 5.10, "stock": 26, "threshold": 10,
        "warehouse": "Aisle 1 - Flour", "daily_rate": 2.2, "morning_bias": 0.35,
        "description": "Stone-milled 100% whole wheat chakki atta 5kg pack.",
    },
    {
        "sku": "BEV-001", "name": "Filter Coffee Powder (250g)", "category": "Beverages & Dairy",
        "price": 6.50, "cost_price": 4.20, "stock": 18, "threshold": 8,
        "warehouse": "Aisle 2 - Tea & Coffee", "daily_rate": 1.6, "morning_bias": 0.65,
        "description": "Traditional South Indian roast and chicory filter coffee blend.",
    },
    {
        "sku": "BEV-002", "name": "Masala Chai Tea Leaves (500g)", "category": "Beverages & Dairy",
        "price": 5.90, "cost_price": 3.80, "stock": 6, "threshold": 10,
        "warehouse": "Aisle 2 - Tea & Coffee", "daily_rate": 2.3, "morning_bias": 0.6,
        "description": "Assam CTC tea leaves infused with cardamom and ginger spice.",
    },
    {
        "sku": "DRY-001", "name": "Fresh Toned Milk (500ml)", "category": "Beverages & Dairy",
        "price": 1.20, "cost_price": 0.85, "stock": 8, "threshold": 15,
        "warehouse": "Chiller Bay 1", "daily_rate": 7.4, "morning_bias": 0.8,
        "description": "Daily pasteurized toned milk pouch 500ml chilled.",
    },
    {
        "sku": "DRY-002", "name": "Set Curd / Dahi (400g)", "category": "Beverages & Dairy",
        "price": 1.60, "cost_price": 1.05, "stock": 0, "threshold": 12,
        "warehouse": "Chiller Bay 2", "daily_rate": 4.8, "morning_bias": 0.55,
        "description": "Thick creamy homogenized fresh set curd tub 400g.",
    },
    {
        "sku": "SNK-001", "name": "Roasted Chana & Sprouts Mix", "category": "Snacks & Packaged Foods",
        "price": 2.20, "cost_price": 1.30, "stock": 22, "threshold": 10,
        "warehouse": "Aisle 3 - Snacks", "daily_rate": 2.5, "morning_bias": 0.25,
        "description": "Crunchy spiced roasted chickpea and moong tea-time snack.",
    },
    {
        "sku": "SNK-002", "name": "Salted Biscuits Pack", "category": "Snacks & Packaged Foods",
        "price": 1.10, "cost_price": 0.65, "stock": 32, "threshold": 15,
        "warehouse": "Aisle 3 - Bakery", "daily_rate": 4.5, "morning_bias": 0.45,
        "description": "Crisp oven-baked light salted tea biscuits family pack.",
    },
    {
        "sku": "SNK-003", "name": "Whole Eggs (Tray of 12)", "category": "Snacks & Packaged Foods",
        "price": 3.60, "cost_price": 2.50, "stock": 4, "threshold": 10,
        "warehouse": "Cooler Rack 1", "daily_rate": 3.4, "morning_bias": 0.75,
        "description": "Farm-fresh white shell eggs hygienically packed tray of 12.",
    },
    {
        "sku": "HSH-001", "name": "Dishwash Liquid Bar", "category": "Household & Daily Essentials",
        "price": 1.80, "cost_price": 1.10, "stock": 28, "threshold": 12,
        "warehouse": "Aisle 4 - Cleaning", "daily_rate": 2.6, "morning_bias": 0.3,
        "description": "Concentrated lime grease-cutter dishwashing bar & gel combo.",
    },
    {
        "sku": "HSH-002", "name": "Bath Soap Pack", "category": "Household & Daily Essentials",
        "price": 4.25, "cost_price": 2.75, "stock": 0, "threshold": 10,
        "warehouse": "Aisle 4 - Personal Care", "daily_rate": 2.1, "morning_bias": 0.25,
        "description": "Mild sandalwood & glycerin nourishing bathing soap value pack.",
    },
    {
        "sku": "HSH-003", "name": "Laundry Detergent (1kg)", "category": "Household & Daily Essentials",
        "price": 5.40, "cost_price": 3.60, "stock": 20, "threshold": 10,
        "warehouse": "Aisle 4 - Laundry", "daily_rate": 1.9, "morning_bias": 0.25,
        "description": "Low-foam enzymes front & top load washing detergent powder 1kg.",
    },
]

DEMO_CUSTOMERS: List[Dict[str, Any]] = [
    {"name": "Priya Sharma", "email": "priya.sharma@example.com", "phone": "+1-555-234-8910", "address": "42 Maple Street", "city": "Springfield", "tax_id": "CUST-101", "notes": "Weekly family grocery shopper"},
    {"name": "Marcus Bennett", "email": "marcus.b@example.com", "phone": "+1-555-390-4412", "address": "118 Oak Avenue", "city": "Springfield", "tax_id": "CUST-102", "notes": "Local tea stall owner buying milk & chai"},
    {"name": "Elena Alvarez", "email": "elena.a@example.com", "phone": "+1-555-774-1920", "address": "905 Pinecrest Rd", "city": "Riverside", "tax_id": "CUST-103", "notes": "Monthly bulk grains & household buyer"},
    {"name": "Rajesh Verma", "email": "rajesh.v@example.com", "phone": "+1-555-482-3109", "address": "17 Cedar Lane", "city": "Springfield", "tax_id": "CUST-104", "notes": "Morning fresh milk, eggs & coffee regular"},
    {"name": "Nadia Kapoor", "email": "nadia.k@example.com", "phone": "+1-555-619-7402", "address": "204 Birch Court", "city": "Oakridge", "tax_id": "CUST-105", "notes": "Evening snacks & household staples customer"},
    {"name": "Tomas Rivera", "email": "tomas.r@example.com", "phone": "+1-555-845-2201", "address": "61 Elm Boulevard", "city": "Riverside", "tax_id": "CUST-106", "notes": "Neighborhood restaurant & kitchen refills"},
]

DEMO_SUPPLIERS: List[Dict[str, Any]] = [
    {"name": "Annapurna Grain & Staples Wholesale", "contact_person": "Rohan Patel", "email": "orders@annapurnawholesale.example", "phone": "+1-800-555-1201", "address": "700 Mandi Road", "city": "Metro Park", "payment_terms": "Net 30"},
    {"name": "DailyFresh Dairy & Beverages Co.", "contact_person": "Hannah Brooks", "email": "supply@dailyfresh.example", "phone": "+1-800-555-3349", "address": "88 Cold Chain Way", "city": "Riverside", "payment_terms": "Net 15"},
    {"name": "CityMart Snacks & Home Needs", "contact_person": "David Kim", "email": "sales@citymartsupply.example", "phone": "+1-800-555-8820", "address": "210 Commerce Cir", "city": "Springfield", "payment_terms": "Net 30"},
]

DEMO_SKUS: List[str] = [p["sku"] for p in DEMO_PRODUCTS]
DEMO_CUST_TAX_IDS: List[str] = [c["tax_id"] for c in DEMO_CUSTOMERS]
DEMO_SUPPLIER_EMAILS: List[str] = [s["email"] for s in DEMO_SUPPLIERS]


def _lcg(seed: int) -> int:
    return (seed * 1664525 + 1013904223) % 4294967296


def _rand_float(seed: int) -> tuple[float, int]:
    nxt = _lcg(seed)
    return nxt / 4294967296.0, nxt


def generate_kirana_history(num_days: int = 50) -> Dict[str, Any]:
    """
    Generates deterministic, mathematically reconciled multi-week kirana history:
    - 50 calendar days of morning/evening invoices (~112 invoices)
    - Weekend spikes (Fri-Sun), early-month household pantry bumps, and gradual organic growth
    - Exact supplier Purchase Orders across 9 multi-week restock batches so
      Sum(Purchases) - Sum(Sales) === DEMO_PRODUCTS[sku].stock for every single item.
    """
    now_utc = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    sold_totals: Dict[str, int] = {p["sku"]: 0 for p in DEMO_PRODUCTS}
    sales_records: List[Dict[str, Any]] = []

    seed = 20261203
    inv_seq = 2001

    for days_ago in range(num_days - 1, -1, -1):
        day_dt = now_utc - timedelta(days=days_ago)
        dow = day_dt.weekday()  # 0=Mon .. 6=Sun
        dom = day_dt.day
        progress = (num_days - 1 - days_ago) / max(1, num_days - 1)  # 0.0 .. 1.0

        # Realistic shop traffic drivers
        growth_factor = 0.88 + progress * 0.34  # Steady shop growth over ~7 weeks
        weekend_factor = 1.48 if dow >= 5 else (1.22 if dow == 4 else 1.0)
        payday_factor = 1.24 if dom <= 6 else (0.94 if 18 <= dom <= 23 else 1.0)
        demand_mult = growth_factor * weekend_factor * payday_factor

        # 2 bills on regular weekdays (morning rush + evening staples), 3 on peak weekend/early-month days
        bills_today = 3 if (dow >= 5 or dom <= 4) else 2

        for slot in range(bills_today):
            hour = 9 if slot == 0 else (13 if (bills_today == 3 and slot == 1) else 19)
            minute = (days_ago * 17 + slot * 23) % 55
            bill_dt = day_dt.replace(hour=hour, minute=minute, second=0)

            cust_idx = (days_ago * 3 + slot + dow) % len(DEMO_CUSTOMERS)
            pay_method = ["upi", "cash", "card"][(inv_seq + slot) % 3]

            lines = []
            for p in DEMO_PRODUCTS:
                r, seed = _rand_float(seed)
                # Morning favors dairy/eggs/tea/coffee; evening favors staples/oil/household/snacks
                slot_weight = p["morning_bias"] if slot == 0 else (1.0 - p["morning_bias"] * 0.45)
                prob = min(0.88, (p["daily_rate"] / (2.4 * bills_today)) * demand_mult * (0.55 + slot_weight))
                if r < prob:
                    r2, seed = _rand_float(seed)
                    base_qty = max(1, round(p["daily_rate"] * demand_mult * (0.38 + r2 * 0.62) / bills_today))
                    qty = min(10, base_qty)
                    lines.append({
                        "sku": p["sku"],
                        "name": p["name"],
                        "quantity": qty,
                        "unit_price": p["price"],
                        "unit_cost": p["cost_price"],
                        "line_total": round(qty * p["price"], 2),
                    })

            # Ensure every generated bill has at least 2 everyday items
            if len(lines) < 2:
                fallback_pair = [DEMO_PRODUCTS[6], DEMO_PRODUCTS[9]] if slot == 0 else [DEMO_PRODUCTS[0], DEMO_PRODUCTS[5]]
                for fp in fallback_pair:
                    if not any(l["sku"] == fp["sku"] for l in lines):
                        qty = 2 if fp["price"] < 3.0 else 1
                        lines.append({
                            "sku": fp["sku"],
                            "name": fp["name"],
                            "quantity": qty,
                            "unit_price": fp["price"],
                            "unit_cost": fp["cost_price"],
                            "line_total": round(qty * fp["price"], 2),
                        })

            for l in lines:
                sold_totals[l["sku"]] += l["quantity"]

            subtotal = round(sum(l["line_total"] for l in lines), 2)
            total_cost = round(sum(l["quantity"] * l["unit_cost"] for l in lines), 2)

            sales_records.append({
                "invoice_number": f"INV-DEMO-{inv_seq}",
                "customer_idx": cust_idx,
                "sale_date": bill_dt.isoformat(),
                "subtotal": subtotal,
                "tax_rate": 0,
                "tax_amount": 0,
                "discount_amount": 0,
                "total_amount": subtotal,
                "total_cost": total_cost,
                "payment_method": pay_method,
                "payment_status": "paid",
                "items": lines,
            })
            inv_seq += 1

    # Distribute required supplier restocks across 9 realistic weekly/bi-weekly POs so
    # Sum(Purchase Qty) - Sum(Sale Qty) === Closing Stock exactly for all 14 products!
    po_days = [51, 44, 37, 30, 23, 17, 11, 6, 2]
    cat_supplier_map = {
        "Groceries & Staples": 0,
        "Beverages & Dairy": 1,
        "Snacks & Packaged Foods": 2,
        "Household & Daily Essentials": 2,
    }

    # First allocate each product's total purchased volume to matching supplier PO days
    # Dairy/eggs restock frequently (6 batches); staples/household restock across 3 main batches
    prod_po_alloc: Dict[str, List[tuple[int, int]]] = {}
    for p in DEMO_PRODUCTS:
        sku = p["sku"]
        total_needed = sold_totals[sku] + p["stock"]
        # Out-of-stock showcase items intentionally skip final recent restock (last PO day 2) so hitting 0 feels authentic
        if p["stock"] == 0:
            candidate_days = [51, 37, 23, 11]
        elif p["category"] in ("Beverages & Dairy", "Snacks & Packaged Foods"):
            candidate_days = [51, 44, 37, 23, 17, 11, 6, 2]
        else:
            candidate_days = [51, 30, 17, 6]

        n_batches = len(candidate_days)
        base_batch = total_needed // n_batches
        rem = total_needed % n_batches
        prod_po_alloc[sku] = []
        for idx, pd_day in enumerate(candidate_days):
            qty = base_batch + (1 if idx < rem else 0)
            if qty > 0:
                prod_po_alloc[sku].append((pd_day, qty))

    # Group allocations by (po_day, supplier_idx) into clean supplier Purchase Orders
    purchase_records: List[Dict[str, Any]] = []
    po_seq = 1001
    for pd_day in po_days:
        for sup_idx in (0, 1, 2):
            po_lines = []
            for p in DEMO_PRODUCTS:
                if cat_supplier_map[p["category"]] != sup_idx:
                    continue
                for alloc_day, alloc_qty in prod_po_alloc[p["sku"]]:
                    if alloc_day == pd_day:
                        po_lines.append({
                            "sku": p["sku"],
                            "name": p["name"],
                            "quantity": alloc_qty,
                            "unit_cost": p["cost_price"],
                            "line_total": round(alloc_qty * p["cost_price"], 2),
                        })
            if not po_lines:
                continue

            po_dt = (now_utc - timedelta(days=pd_day)).replace(hour=7, minute=30, second=0)
            subtotal = round(sum(l["line_total"] for l in po_lines), 2)
            purchase_records.append({
                "purchase_number": f"PO-DEMO-{po_seq}",
                "supplier_idx": sup_idx,
                "purchase_date": po_dt.isoformat(),
                "subtotal": subtotal,
                "tax_rate": 0,
                "tax_amount": 0,
                "discount_amount": 0,
                "total_amount": subtotal,
                "payment_method": ["bank_transfer", "card", "upi"][sup_idx % 3],
                "status": "received",
                "items": po_lines,
            })
            po_seq += 1

    return {
        "categories": DEMO_CATEGORIES,
        "products": DEMO_PRODUCTS,
        "customers": DEMO_CUSTOMERS,
        "suppliers": DEMO_SUPPLIERS,
        "purchases": purchase_records,
        "sales": sales_records,
    }
