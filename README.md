<div align="center">

# 🛒 ShopDesk — 3D Digital Inventory & Sales Management System

**Full-stack local shop & kirana inventory, POS billing, CRM directory, periodic accounting, and ML demand forecasting platform with an interactive React Three Fiber 3D interface.**

[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=000)](https://react.dev/)
[![Three.js & R3F](https://img.shields.io/badge/Three.js-R3F_WebGL_3D-000000?style=for-the-badge&logo=threedotjs&logoColor=fff)](https://docs.pmnd.rs/react-three-fiber)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=fff)](https://tailwindcss.com/)
[![Python Flask](https://img.shields.io/badge/Flask-3.0-000000?style=for-the-badge&logo=flask&logoColor=fff)](https://flask.palletsprojects.com/)
[![pandas](https://img.shields.io/badge/pandas-Feature_Engineering-150458?style=for-the-badge&logo=pandas&logoColor=fff)](https://pandas.pydata.org/)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-TimeSeriesSplit_ML-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=fff)](https://scikit-learn.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=000)](https://supabase.com/)

<br />

[Core Modules](#-core-modules) •
[Architecture](#-system-architecture) •
[ML Pipeline](#-ml-forecasting-pipeline) •
[API Reference](#-api-endpoints) •
[Quick Start](#-quick-start) •
[Security](#-security--secret-hygiene)

</div>

---

## ✨ Why ShopDesk?

ShopDesk replaces fragmented spreadsheets and static POS tools with a fast, glassmorphic retail workstation powered by **live Supabase PostgreSQL sync**, **real-time WebSocket stock alerts**, **GPU-accelerated 3D product & stock visualizations**, and a **multi-model Python forecasting engine** trained on actual transaction histories.

* **⚡ Persistent Cross-Tab State + Realtime Sync:** Zustand stores stay synchronized with Supabase PostgreSQL and WebSocket channels (`postgres_changes`), preserving edits and demo datasets seamlessly across tabs and browser reloads.
* **🧊 Non-Overlapping 3D Spatial Scenes:** Built with React Three Fiber (`WebGLErrorBoundary`, `webglcontextlost` recovery, shared memoized geometries):
  * `LoginPortal` — glowing concentric energy rings & interactive entrance gate.
  * `ProductCarousel3D` — compact ~`0.58x` product cards on holographic pedestals with radial chord bounds (`Box3` overlap-free), scene depth fog, and auto-fitted `fov: 40` camera framing.
  * `InventoryBars3D` & `StockAlertOrbs` — volumetric live stock pillars and pulsing warning orbs.
  * `Analytics3DScene` — 3D revenue vs. forecast pillars and demand velocity ring.
* **📦 Trigger-Safe Inventory Accounting:** PostgreSQL triggers (`trg_purchase_item_stock_in`, `trg_sale_item_stock_out`) and `update_inventory()` keep quantities, low/out-of-stock alert views, and `inventory_transactions` audit trails consistent.
* **🛍️ 50-Day Everyday Kirana Showcase Mode:** One-click **Load Showcase Data**, **Re-seed**, and **Clear Demo Data** controls generate 50 days of realistic everyday grocery, dairy, snack, and household items (14 SKUs, 6 customers, 3 suppliers, multi-week purchase orders, and daily POS bills) while keeping custom user SKUs safe.

---

## 📦 Core Modules

| Module | Key Files | Capabilities |
|---|---|---|
| **1. Access & RBAC** | [LoginPage.jsx](frontend/src/pages/LoginPage.jsx), [UsersPage.jsx](frontend/src/pages/UsersPage.jsx), [auth.py](backend/middleware/auth.py) | Supabase Auth sign-up/sign-in, Bearer JWT validation (`PyJWT`), automatic profile creation (`handle_new_user`), `admin` & `staff` roles, 3D portal entry |
| **2. Catalogue** | [CataloguePage.jsx](frontend/src/pages/CataloguePage.jsx), [ProductCarousel3D.jsx](frontend/src/components/three/ProductCarousel3D.jsx) | Category badges & filters, keyword search, sorting, active/archived filters, CRUD modals, 3D Carousel ↔ Glassmorphic Grid toggle |
| **3. Live Inventory** | [InventoryPage.jsx](frontend/src/pages/InventoryPage.jsx), [InventoryBars3D.jsx](frontend/src/components/three/InventoryBars3D.jsx), [StockAlertOrbs.jsx](frontend/src/components/three/StockAlertOrbs.jsx) | Real-time Supabase subscriptions, inline stock adjustments, audit log inspection, In Stock / Low Stock / Out of Stock views |
| **4. Transactions & POS** | [TransactionsPage.jsx](frontend/src/pages/TransactionsPage.jsx), [InvoiceModal.jsx](frontend/src/components/ui/InvoiceModal.jsx) | Customer POS checkout cart, inbound supplier Purchase Orders, automatic stock updates, printable HTML/PDF receipts |
| **5. CRM & Reports** | [RelationshipsPage.jsx](frontend/src/pages/RelationshipsPage.jsx), [relationships_routes.py](backend/routes/relationships_routes.py) | Customer & supplier CRUD, order history modals, `pandas`-aggregated **Daily / Monthly / Yearly** revenue, COGS, profit & cash-flow reports + CSV/PDF export |
| **6. ML Insights** | [InsightsPage.jsx](frontend/src/pages/InsightsPage.jsx), [ml_forecaster.py](backend/services/ml_forecaster.py), [Analytics3DScene.jsx](frontend/src/components/three/Analytics3DScene.jsx) | 23 engineered `pandas` features, walk-forward `TimeSeriesSplit` CV benchmarking, `7D`/`14D`/`30D` forecasts & per-SKU stockout urgency |

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Frontend["Frontend SPA (React 18 + Three.js / R3F + Vite)"]
        Pages["Pages & Glassmorphic UI"]
        R3F["3D WebGL Scenes (Portal, Carousel, Stock Bars, Alert Orbs, Analytics)"]
        Stores["Zustand Stores & Sync Adapters"]
        Pages --> Stores
        R3F --> Stores
    end

    subgraph Backend["Backend REST & ML Server (Python Flask 3)"]
        MW["PyJWT Auth & RBAC Middleware"]
        BP["7 Flask Blueprints (/api/auth, catalogue, inventory, transactions, relationships, analytics, showcase)"]
        ML["ml_forecaster.py (pandas + scikit-learn)"]
        Demo["kirana_showcase.py (50-Day Generator)"]
        MW --> BP
        BP --> ML
        BP --> Demo
    end

    subgraph Supabase["Supabase Cloud (PostgreSQL + Auth + Realtime)"]
        PG["Tables, Views, RLS Policies & PL/pgSQL Triggers"]
        Auth["Supabase Auth"]
        RT["Realtime Engine (WebSockets)"]
    end

    Stores <-->|"REST API + Bearer JWT"| BP
    Stores <-->|"Session & Auth"| Auth
    Stores <-->|"postgres_changes Channel"| RT
    BP <-->|"Service Role + Paginated Queries"| PG
    RT <-->|"Live DB Events"| PG
```

---

## 🤖 ML Forecasting Pipeline

Implemented in [`backend/services/ml_forecaster.py`](backend/services/ml_forecaster.py) and loaded with PostgREST pagination in [`backend/routes/analytics_routes.py`](backend/routes/analytics_routes.py) so histories exceeding `1,000` line items are never truncated:

1. **Timestamp & Numeric Hygiene:** Normalizes mixed-precision ISO timestamps (`format="mixed"`, UTC) and guards missing/nullable numeric columns cleanly.
2. **23 Causal `pandas` Features (`FEATURE_COLUMNS`):**
   * **Trend & Seasonality:** `day_idx`, `dow`, `is_weekend`, `is_friday`, `sin_dow`, `cos_dow`, `sin_dow2`, `cos_dow2`, `is_early_month`, `dom_sin`, `dom_cos`.
   * **Causal Lags:** `lag_1`, `lag_2`, `lag_7`, `lag_14`.
   * **Rolling Windows (7D & 14D shifted):** `mean`, `std`, `min`, `max`.
3. **Walk-Forward Cross-Validation (`TimeSeriesSplit`):** Benchmarks 3 scikit-learn pipelines (`RandomForestRegressor`, `GradientBoostingRegressor`, and scaled `Ridge`) via out-of-sample CV `MAE`, `RMSE`, and `R²`, selects the lowest-RMSE winner, surfaces top engineered feature signals, and generates recursive `7D`, `14D`, and `30D` store + per-SKU demand/stockout projections.
4. **Strict Insufficient-Data Guard:** When fewer than `3` sales across `2` distinct days exist, the API & UI render an explicit empty/insufficient-history state with zero fabricated numbers.

---

## 🛠️ Languages & Tech Stack

| Layer | Languages | Key Technologies |
|---|---|---|
| **Frontend UI & State** | JSX, JavaScript, HTML, CSS | React 18, Vite 5, React Router, Zustand, Framer Motion, Tailwind CSS, Recharts, Lucide React |
| **3D WebGL Rendering** | JSX, JavaScript | Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` |
| **API & ML Engine** | Python | Flask 3, Flask-CORS, PyJWT, `pandas`, `scikit-learn`, `numpy`, `supabase`, Gunicorn |
| **Database Layer** | PostgreSQL SQL, PL/pgSQL | Tables, views, indexes, Row-Level Security (RLS), RPCs & stock triggers |
| **Manifests & Docs** | JSON, Markdown | `package.json`, `requirements.txt`, `.env.example`, `README.md` |

---

## 📁 Project Structure

<details>
<summary><strong>Click to expand full repository directory tree</strong></summary>

```text
Shopdesk/
├── README.md
├── .gitignore
├── index.html                           # Standalone static HTML prototype (runtime-configured, zero keys)
├── supabase/
│   ├── schema.sql                       # Core tables, views, RLS policies, functions & triggers
│   ├── modules_4_5_6.sql                # Transactions, CRM, triggers & RPC SQL module
│   └── showcase_seed_reset.sql          # SQL showcase seed & reset routines
├── backend/
│   ├── app.py                           # Flask app factory, CORS & blueprint registration
│   ├── config.py                        # Environment variable loader & config classes
│   ├── requirements.txt                 # Python dependencies
│   ├── .env.example                     # Backend env template (real .env gitignored)
│   ├── middleware/
│   │   └── auth.py                      # Bearer JWT verification & RBAC decorators
│   ├── routes/
│   │   ├── auth_routes.py               # /api/auth routes
│   │   ├── catalogue_routes.py          # /api/catalogue routes
│   │   ├── inventory_routes.py          # /api/inventory routes
│   │   ├── transactions_routes.py       # /api/transactions routes
│   │   ├── relationships_routes.py      # /api/relationships routes
│   │   ├── analytics_routes.py          # /api/analytics paginated ML routes
│   │   └── showcase_routes.py           # /api/showcase seed/status/clear routes
│   └── services/
│       ├── supabase_client.py           # Supabase Anon & Admin client singletons
│       ├── kirana_showcase.py           # Deterministic 50-day kirana shop generator
│       └── ml_forecaster.py             # pandas + scikit-learn forecasting & reports
└── frontend/
    ├── index.html                       # Vite SPA shell
    ├── package.json
    ├── vite.config.js                   # Dev server (port 3000) & manual vendor chunks
    ├── tailwind.config.js               # Dark glassmorphism & neon cyber palette
    ├── postcss.config.js
    ├── .env.example                     # Frontend env template (real .env gitignored)
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── lib/
        │   ├── api.js                   # Authenticated REST wrapper
        │   ├── supabase.js              # Supabase JS + Realtime client
        │   ├── storeSync.js             # Inventory normalization & merge utilities
        │   └── showcaseDataset.js       # Client-side 50-day kirana showcase payload
        ├── stores/                      # authStore, catalogueStore, inventoryStore, transactionsStore, relationshipsStore, analyticsStore, showcaseStore
        ├── components/
        │   ├── layout/                  # MainLayout, Sidebar, TopBar, AppStateCoordinator
        │   ├── three/                   # AnimatedBackground, LoginPortal, ProductCarousel3D, InventoryBars3D, StockAlertOrbs, Analytics3DScene, FloatingCard, WebGLErrorBoundary
        │   └── ui/                      # GlassCard, Modal, InvoiceModal, StatusBadge, SearchBar, AnimatedCounter, LoadingSpinner, PageTransition, AlertNotification
        └── pages/                       # LoginPage, DashboardPage, CataloguePage, InventoryPage, TransactionsPage, RelationshipsPage, InsightsPage, UsersPage
```

</details>

---

## 🔌 API Endpoints

<details>
<summary><strong>Click to expand Flask API endpoints across all 7 blueprints</strong></summary>

| Blueprint / Prefix | Endpoints |
|---|---|
| **Root / Health** | `GET /`, `GET /api/health` |
| `/api/auth` | `POST /signup`, `POST /login`, `POST /logout`, `GET /me`, `PUT /profile`, `GET /users`, `PUT /users/<id>/role` |
| `/api/catalogue` | `GET/POST /categories`, `PUT/DELETE /categories/<id>`, `GET/POST /products`, `GET/PUT/DELETE /products/<id>` |
| `/api/inventory` | `GET /`, `GET /stats`, `GET /alerts`, `PUT /<product_id>`, `POST /adjust`, `GET /transactions`, `GET /product/<product_id>` |
| `/api/transactions` | `GET/POST /sales`, `GET /sales/<id>`, `GET/POST /purchases`, `GET /purchases/<id>` |
| `/api/relationships` | `GET/POST /customers`, `PUT/DELETE /customers/<id>`, `GET /customers/<id>/history`, `GET/POST /suppliers`, `PUT/DELETE /suppliers/<id>`, `GET /suppliers/<id>/history`, `GET /reports` |
| `/api/analytics` | `GET /insights?horizon=7\|14\|30`, `POST /forecast` |
| `/api/showcase` | `GET /status`, `POST /seed`, `POST /clear` |

</details>

---

## 🚀 Quick Start

### 1️⃣ Database Setup (Supabase)

1. Create a Supabase project and open the **SQL Editor**.
2. Execute [`supabase/schema.sql`](supabase/schema.sql) (and [`supabase/modules_4_5_6.sql`](supabase/modules_4_5_6.sql) if deploying modular CRM/transaction updates separately).
3. Copy your project's URL and API keys from **Project Settings → API** into local `.env` files (never commit `.env` files).

### 2️⃣ Backend API (Python Flask — Port `5000`)

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

Fill in `backend/.env`:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
JWT_SECRET=your_supabase_jwt_secret
FLASK_ENV=development
FLASK_PORT=5000
```

Start the Flask server:

```bash
python app.py
```

*Health check:* `http://localhost:5000/api/health`

### 3️⃣ Frontend App (React 18 + Vite — Port `3000`)

```bash
cd frontend
npm install
copy .env.example .env
```

Fill in `frontend/.env`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server:

```bash
npm run dev
```

*Open `http://localhost:3000/` in your browser.*

---

## 🛡️ Security & Secret Hygiene

* **Zero Tracked Secrets:** All `.env`, `.env.*`, `*.pem`, `*.key`, `*.secret`, `secrets.*`, `node_modules/`, `dist/`, and `__pycache__/` paths are excluded by [`.gitignore`](.gitignore); only placeholder [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) templates are versioned.
* **JWT + RBAC Enforcement:** Protected Flask routes validate Supabase Bearer tokens via [`backend/middleware/auth.py`](backend/middleware/auth.py) and enforce `admin` / `staff` roles alongside PostgreSQL Row-Level Security (RLS) policies in [`supabase/schema.sql`](supabase/schema.sql).
