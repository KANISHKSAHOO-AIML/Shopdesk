<div align="center">

# ShopDesk — 3D Digital Inventory & Sales Management System

**Full-stack local shop & retail inventory, POS billing, CRM, periodic financial reporting, and ML demand forecasting platform with an interactive React Three Fiber 3D interface.**

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=000)
![Three.js](https://img.shields.io/badge/Three.js_%2F_R3F-WebGL_3D-000000?style=flat-square&logo=threedotjs&logoColor=fff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=fff)
![Python Flask](https://img.shields.io/badge/Flask-3.0-000000?style=flat-square&logo=flask&logoColor=fff)
![pandas](https://img.shields.io/badge/pandas-Data_%26_Features-150458?style=flat-square&logo=pandas&logoColor=fff)
![scikit-learn](https://img.shields.io/badge/scikit--learn-TimeSeriesSplit_ML-F7931E?style=flat-square&logo=scikitlearn&logoColor=fff)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_Realtime-3ECF8E?style=flat-square&logo=supabase&logoColor=000)

</div>

---

## Overview

**ShopDesk** combines a responsive dark glassmorphic UI, GPU-accelerated **React Three Fiber** 3D product & inventory scenes, real-time **Supabase PostgreSQL** persistence, and a **Python (`pandas` + `scikit-learn`)** time-series forecasting backend tailored for everyday retail and kirana shop workflows.

### Key Highlights

* **Centralized Live State + Realtime Sync:** Zustand stores synchronized across tabs and reloads with Supabase PostgreSQL & WebSocket Realtime (`postgres_changes`).
* **Compact Non-Overlapping 3D Catalogue Carousel:** 3D product cards seated on holographic pedestals with radial chord-spacing bounds (`Box3`-safe layout), depth fog, auto-fitted camera distance, and instant switch to a filterable 2D Grid view.
* **Atomic Stock & Audit Accounting:** PostgreSQL triggers (`trg_purchase_item_stock_in`, `trg_sale_item_stock_out`) and `update_inventory()` keep stock quantities, low-stock alerts, out-of-stock alerts, and audit logs (`inventory_transactions`) consistent.
* **Walk-Forward ML Forecasting (`pandas` + `scikit-learn`):** Engineers 23 calendar, lag (`1D`/`2D`/`7D`/`14D`), and rolling features; benchmarks `RandomForestRegressor`, `GradientBoostingRegressor`, and `Ridge` with `TimeSeriesSplit` cross-validation; and outputs multi-horizon (`7D`, `14D`, `30D`) revenue and per-SKU stockout forecasts.
* **Opt-In 50-Day Everyday Kirana Showcase Mode:** Load, re-seed, or clear a realistic 50-day local-shop dataset (14 everyday grocery/dairy/snack/household SKUs, 6 customers, 3 suppliers, multi-week restock POs, and reconciled daily bills) without overwriting user-created products.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Frontend["Frontend (React 18 + Three.js / R3F + Vite)"]
        UI["Pages & Glassmorphic UI"]
        R3F["3D Scenes (LoginPortal, ProductCarousel3D, InventoryBars3D, StockAlertOrbs, Analytics3DScene)"]
        Stores["Zustand Stores & Sync Helpers"]
        UI --> Stores
        R3F --> Stores
    end

    subgraph Backend["Backend API & ML Engine (Python Flask)"]
        AuthMW["JWT Auth & RBAC Middleware"]
        Routes["Flask Blueprints (/api/auth, catalogue, inventory, transactions, relationships, analytics, showcase)"]
        ML["ML Forecaster & Periodic Reports (pandas + scikit-learn)"]
        DemoGen["50-Day Kirana Showcase Generator"]
        AuthMW --> Routes
        Routes --> ML
        Routes --> DemoGen
    end

    subgraph Supabase["Supabase Cloud (PostgreSQL + Auth + Realtime)"]
        DB["Tables, Views, RLS Policies & PL/pgSQL Triggers"]
        Auth["Supabase Auth"]
        RT["Realtime Engine (WebSockets)"]
    end

    Stores <-->|"REST + Bearer JWT"| Routes
    Stores <-->|"Auth & Session"| Auth
    Stores <-->|"Realtime Channel"| RT
    Routes <-->|"Service Role & SQL RPCs"| DB
    RT <-->|"Postgres Changes"| DB
```

---

## Languages & Technology Stack

| Area | Languages | Key Frameworks & Tools |
|---|---|---|
| **Frontend UI & 3D** | JSX, JavaScript, HTML, CSS | React 18, Vite, React Router, Zustand, Framer Motion, Tailwind CSS, Recharts, Lucide React |
| **3D WebGL Scenes** | JSX, JavaScript | Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` |
| **Backend & Auth API** | Python | Flask 3, Flask-CORS, PyJWT, `python-dotenv`, Gunicorn, `supabase` Python client |
| **Data & ML Forecasting** | Python | `pandas`, `scikit-learn`, `numpy` |
| **Database & Triggers** | PostgreSQL SQL, PL/pgSQL | Supabase PostgreSQL tables, views, RLS policies, stored procedures & triggers |
| **Config & Docs** | JSON, Markdown | `package.json`, `requirements.txt`, `.env.example`, `README.md` |

---

## Core Modules

1. **Access & Role-Based Control ([LoginPage.jsx](frontend/src/pages/LoginPage.jsx), [UsersPage.jsx](frontend/src/pages/UsersPage.jsx))**
   * Supabase Auth sign-up/sign-in, JWT verification in [auth.py](backend/middleware/auth.py), automated `profiles` provisioning via `handle_new_user`, `admin` vs `staff` role guards, and 3D `LoginPortal`.
2. **Product & Category Catalogue ([CataloguePage.jsx](frontend/src/pages/CataloguePage.jsx), [ProductCarousel3D.jsx](frontend/src/components/three/ProductCarousel3D.jsx))**
   * Category management, search, sorting, active/archived filters, CRUD modals, and toggle between the non-overlapping 3D Carousel (`fov: 40`, auto-fit bounds, compact pedestals) and 2D Grid cards.
3. **Live Inventory & Alerts ([InventoryPage.jsx](frontend/src/pages/InventoryPage.jsx), [InventoryBars3D.jsx](frontend/src/components/three/InventoryBars3D.jsx), [StockAlertOrbs.jsx](frontend/src/components/three/StockAlertOrbs.jsx))**
   * Live stock counts hydrated directly from shared state & `inventory_with_products`, inline stock adjustments, audit history (`inventory_transactions`), **In Stock / Low Stock / Out of Stock** classification, and interactive 3D bars & alert orbs.
4. **Transactions, POS Billing & Purchases ([TransactionsPage.jsx](frontend/src/pages/TransactionsPage.jsx), [InvoiceModal.jsx](frontend/src/components/ui/InvoiceModal.jsx))**
   * Customer POS checkout cart and supplier inbound Purchase Orders wired to PostgreSQL stock triggers (`handle_purchase_item_insert`, `handle_sale_item_insert`) and printable HTML/PDF invoices.
5. **Relationships & Financial Reports ([RelationshipsPage.jsx](frontend/src/pages/RelationshipsPage.jsx), [relationships_routes.py](backend/routes/relationships_routes.py))**
   * Customer & Supplier CRUD directories, per-account order history modals, and `pandas`-aggregated **Daily / Monthly / Yearly** revenue, COGS, gross profit, purchase spend, and net cash flow reports with CSV & printable PDF export.
6. **ML Insights & Demand Forecasting ([InsightsPage.jsx](frontend/src/pages/InsightsPage.jsx), [ml_forecaster.py](backend/services/ml_forecaster.py), [Analytics3DScene.jsx](frontend/src/components/three/Analytics3DScene.jsx))**
   * Evaluates 3 candidate pipelines (`RandomForestRegressor`, `GradientBoostingRegressor`, `Ridge`) via `TimeSeriesSplit`, reports CV `MAE` / `RMSE` / `R²` + feature importances, forecasts `7D`, `14D`, and `30D` revenue/profit/units plus per-SKU stockout urgency, and gracefully shows an explicit insufficient-data state when history is sparse.
7. **50-Day Kirana Showcase Controls ([TopBar.jsx](frontend/src/components/layout/TopBar.jsx), [showcase_routes.py](backend/routes/showcase_routes.py), [kirana_showcase.py](backend/services/kirana_showcase.py))**
   * One-click **Load Showcase Data**, **Re-seed**, and **Clear Demo Data** actions persisted cleanly in Supabase while preserving custom user-created SKUs.

---

## Project Structure

```text
Shopdesk/
├── README.md
├── index.html                           # Standalone static HTML prototype shell
├── supabase/
│   ├── schema.sql                       # Core tables, views, RLS policies, functions & triggers
│   ├── modules_4_5_6.sql                # Transactions, CRM, triggers & RPCs extension SQL
│   └── showcase_seed_reset.sql          # SQL showcase seed & reset routines
├── backend/
│   ├── app.py                           # Flask app factory, CORS & blueprint registration
│   ├── config.py                        # Environment loader & config classes
│   ├── requirements.txt                 # Python dependencies
│   ├── .env.example                     # Backend environment variable template
│   ├── middleware/
│   │   └── auth.py                      # Bearer JWT verification & RBAC decorators
│   ├── routes/
│   │   ├── auth_routes.py               # /api/auth endpoints
│   │   ├── catalogue_routes.py          # /api/catalogue endpoints
│   │   ├── inventory_routes.py          # /api/inventory endpoints
│   │   ├── transactions_routes.py       # /api/transactions endpoints
│   │   ├── relationships_routes.py      # /api/relationships endpoints
│   │   ├── analytics_routes.py          # /api/analytics endpoints (paginated + ML)
│   │   └── showcase_routes.py           # /api/showcase seed/status/clear endpoints
│   └── services/
│       ├── supabase_client.py           # Supabase Anon & Service Role clients
│       ├── kirana_showcase.py           # 50-day kirana shop history generator
│       └── ml_forecaster.py             # pandas + scikit-learn forecasting & periodic reports
└── frontend/
    ├── index.html                       # Vite SPA entry point
    ├── package.json                     # React, R3F, Three.js, Tailwind & Vite manifest
    ├── vite.config.js                   # Dev server (port 3000) & manual vendor chunks
    ├── tailwind.config.js               # Dark glassmorphism & neon cyber palette
    ├── postcss.config.js
    ├── .env.example                     # Frontend environment variable template
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── lib/
        │   ├── api.js                   # Authenticated API wrapper
        │   ├── supabase.js              # Supabase JS + Realtime client
        │   ├── storeSync.js             # Inventory normalization & merge helpers
        │   └── showcaseDataset.js       # Client-side 50-day kirana generator
        ├── stores/
        │   ├── authStore.js
        │   ├── catalogueStore.js
        │   ├── inventoryStore.js
        │   ├── transactionsStore.js
        │   ├── relationshipsStore.js
        │   ├── analyticsStore.js
        │   └── showcaseStore.js
        ├── components/
        │   ├── layout/                  # MainLayout, Sidebar, TopBar, AppStateCoordinator
        │   ├── three/                   # AnimatedBackground, LoginPortal, ProductCarousel3D, InventoryBars3D, StockAlertOrbs, Analytics3DScene, FloatingCard, WebGLErrorBoundary
        │   └── ui/                      # GlassCard, Modal, InvoiceModal, StatusBadge, SearchBar, AnimatedCounter, LoadingSpinner, PageTransition, AlertNotification
        └── pages/                       # LoginPage, DashboardPage, CataloguePage, InventoryPage, TransactionsPage, RelationshipsPage, InsightsPage, UsersPage
```

---

## API Blueprints Overview

| Prefix | Highlights |
|---|---|
| `/api/health` | `GET /api/health` — API health and Supabase configuration check |
| `/api/auth` | `/signup`, `/login`, `/logout`, `/me`, `/profile`, `/users`, `/users/<id>/role` |
| `/api/catalogue` | `GET/POST/PUT/DELETE` for `/categories` and `/products` |
| `/api/inventory` | `GET /`, `/stats`, `/alerts`, `PUT /<product_id>`, `POST /adjust`, `GET /transactions` |
| `/api/transactions` | `GET/POST /sales`, `GET /sales/<id>`, `GET/POST /purchases`, `GET /purchases/<id>` |
| `/api/relationships` | CRUD & history for `/customers` & `/suppliers`, plus `GET /reports` (`daily`/`monthly`/`yearly`) |
| `/api/analytics` | `GET /insights?horizon=7\|14\|30` & `POST /forecast` (`pandas` + `scikit-learn`) |
| `/api/showcase` | `GET /status`, `POST /seed`, `POST /clear` |

---

## Quick Start

### 1. Database Setup (Supabase)

1. Create a Supabase project and open the **SQL Editor**.
2. Execute [`supabase/schema.sql`](supabase/schema.sql) (and [`supabase/modules_4_5_6.sql`](supabase/modules_4_5_6.sql) if setting up incremental transactions/CRM routines separately).
3. Copy your `Project URL`, `anon public` key, `service_role` key, and JWT secret from **Project Settings -> API**.

### 2. Backend Setup (Python Flask)

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Linux / macOS:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

Configure `backend/.env`:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
JWT_SECRET=your_supabase_jwt_secret
FLASK_ENV=development
FLASK_PORT=5000
```

Run the API server:

```bash
python app.py
```

*API health check:* `http://localhost:5000/api/health`

### 3. Frontend Setup (React 18 + Vite)

```bash
cd frontend
npm install
copy .env.example .env
```

Configure `frontend/.env`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:5000/api
```

Run the Vite development server:

```bash
npm run dev
```

*Open `http://localhost:3000/` in your browser.*

---

## Security & Secrets Hygiene

* Live credentials belong strictly in `backend/.env` and `frontend/.env`, both excluded by [`.gitignore`](.gitignore).
* Row-Level Security (RLS) policies in [`supabase/schema.sql`](supabase/schema.sql) govern authenticated reads and `admin`-restricted writes alongside JWT checks in [`backend/middleware/auth.py`](backend/middleware/auth.py).
