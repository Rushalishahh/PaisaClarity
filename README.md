# PaisaClarity — Privacy-First Personal Finance Assistant & AI Copilot

[![Backend Tests](https://img.shields.io/badge/pytest-179%20passed-brightgreen.svg)](docs/final-product-verification.md)
[![Backend Coverage](https://img.shields.io/badge/coverage-84%25%20statements-brightgreen.svg)](docs/final-product-verification.md)
[![pip-audit](https://img.shields.io/badge/pip--audit-0%20vulnerabilities%20(py3.11)-brightgreen.svg)](docs/final-product-verification.md)
[![PostgreSQL Integration](https://img.shields.io/badge/postgresql-18.6%20verified-blue.svg)](docs/postgresql-validation.md)
[![Browser E2E](https://img.shields.io/badge/playwright-2%20suites%20passed-success.svg)](docs/final-product-verification.md)
[![Frontend Unit Tests](https://img.shields.io/badge/frontend%20tests-17%20passed-brightgreen.svg)](docs/final-product-verification.md)
[![Frontend Quality](https://img.shields.io/badge/eslint-0%20errors-brightgreen.svg)](docs/final-product-verification.md)
[![npm audit](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-brightgreen.svg)](docs/final-product-verification.md)
[![Python](https://img.shields.io/badge/python-3.11-blue.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/react-19-cyan.svg)](https://react.dev/)

**PaisaClarity** is a production-hardened, privacy-centric personal finance assistant and intelligent ledger engineered for the Indian banking and investment ecosystem. 

Unlike traditional trackers that demand open banking credentials or store private statements on disk, PaisaClarity processes multi-format bank statements (PDF, CSV, Excel) **entirely in server memory**, normalizes transactions into double-entry ledgers with **exact Decimal arithmetic**, prevents double-counting on inter-account transfers, and pairs verified data with a **secure AI Copilot** powered by deterministic tool calling.

---

## Deployment & Staging Status

> [!NOTE]
> **Deployment & Verification Status**: All local backend APIs, Alembic PostgreSQL migrations, frontend UI/UX redesign and branding unification, 15-case statement upload tests, `npm audit` dependency remediation (`0` vulnerabilities), live Google Gemini REST API (`gemini-flash-lite-latest`) end-to-end verification across **all 12 / 12 registered AI tools**, security hardening checks, and Playwright browser flows have been verified on `phase-14-ui-ux-redesign` ([docs/final-product-verification.md](docs/final-product-verification.md)). **Live OpenAI REST API verification, live production Render/Vercel deployment, upstream proxy-header rewriting, and production Supabase Alembic migrations have NOT yet been executed** and remain pending explicit approval.

---

## The Problem PaisaClarity Solves

1. **Privacy Insecurity in Modern Fintech**: Most financial trackers upload and store raw banking statements or passwords on cloud object stores, introducing massive data leakage risks.
2. **Floating-Point Arithmetic Drift**: Naive budget tools use IEEE-754 floating-point numbers (`0.1 + 0.2 = 0.30000000000000004`), leading to balance drift over large transaction histories.
3. **Double-Counting Transfers**: Moving money between savings and checking accounts is often recorded as both an expense and income, distorting true savings rates and cash flow metrics.
4. **Hallucinating AI Advisors**: Standard LLM chat interfaces invent mathematical totals when answering financial questions. PaisaClarity forces the AI to execute server-side verified SQL tools with enforced multi-tenant boundaries.

---

## Application Previews

Captured cleanly from an isolated local PostgreSQL demo workspace (`aarav.sharma@paisaclarity.demo`, synthetic INR data):

| Dashboard Overview | Deduplicated Transaction Ledger |
| :---: | :---: |
| ![PaisaClarity Dashboard](frontend-react/public/previews/dashboard-preview.png) | ![PaisaClarity Transactions](frontend-react/public/previews/transactions-preview.png) |

| Monthly Budgets & Alerts | Read-Only AI Financial Copilot |
| :---: | :---: |
| ![PaisaClarity Budgets](frontend-react/public/previews/budgets-preview.png) | ![PaisaClarity AI Copilot](frontend-react/public/previews/copilot-preview.png) |

---

## Core Capabilities & Features

| Domain | Feature | Technical Implementation |
| :--- | :--- | :--- |
| **Ingestion** | Multi-Format Statement Parsing | In-memory extraction from PDF (tabular and text via `pdfplumber`), CSV, and Excel (`.xlsx`, `.xls`). 10MB ceiling, empty file rejection, and zero disk writes. |
| **Ledger** | Accounts & Reconciliation | Separation of verified bank accounts from unassigned placeholder accounts. Unreconciled accounts are excluded from net worth until reconciled. |
| **Categorization** | Deterministic Engine | Whole-word regex matching tuned for Indian banking narratives (UPI, NEFT, RTGS, IMPS, POS, Swiggy, Zomato, Zerodha, etc.). |
| **Transactions** | Double-Entry & Transfer Pairing | Classifies transactions into `debit`, `credit`, and `transfer`. Inter-account movements are paired and excluded from income and spend aggregates. |
| **Deduplication** | Composite Source Row Tracking | Prevents double-counting using `source_statement_id` + `source_row_index` composite uniqueness, plus fuzzy key hashing for cross-statement safety. |
| **Budgets** | Category & Global Limits | Tracks dynamic spending against monthly limits with real-time 80% threshold alerts and over-budget warnings. |
| **Savings Goals** | Target Milestones & Sinking Funds | Progressive contribution tracking with target dates and negative-balance guardrails. |
| **Cash Flow** | Recurring Payment Intelligence | Identifies subscription patterns (Netflix, Spotify, SIPs, utilities) and forecasts month-ahead obligations. |
| **Alerts** | Proactive Threshold Triggers | Event-driven alert generation for budget breaches, unusual transaction spikes ($>2\times$ baseline), and anomalous debits. |
| **AI Copilot** | Secure Financial Assistant | Tool-calling assistant with 12 deterministic financial tools. Strictly enforces authenticated `user_id` server binding; mock AI prohibited in production. |
| **Categories** | Custom Categories & Rules | Full user category CRUD alongside protected built-in system categories and persistent merchant categorization rules (`/categories`). |
| **Reporting** | Executive Financial Reports | In-memory generation of CSV transaction registers (with formula injection defense) and executive PDF financial reports. |
| **Reality Check** | Mutual Fund & Policy Valuation | Compares policy XIRR against mutual fund benchmarks using live Net Asset Values (NAV) from the AMFI API (`mfapi.in`), with cost-basis fallback for equities or offline states. |

---

## System Architecture

```mermaid
flowchart TD
    Client["React 19 Frontend\n(Vite 8, Tailwind v4, Recharts 3)"]
    API["FastAPI Backend\n(Python 3.11, Uvicorn, SlowAPI)"]
    DB[("PostgreSQL 16/18 Database\n(SQLAlchemy 2.0, Alembic)")]
    AI["AI Copilot Provider\n(Google Gemini / OpenAI REST)"]
    External["AMFI Mutual Fund API\n(Live NAV Feeds)"]

    Client -->|"JWT Bearer Auth & REST JSON"| API
    API -->|"Connection Pool (pool_pre_ping)"| DB
    API -->|"Tool-Calling (Server-Bound user_id)"| AI
    API -->|"External Market Data"| External
```

For complete technical specifications, see [docs/architecture.md](docs/architecture.md).

---

## Database Architecture & Design

PaisaClarity models a complete personal finance ecosystem across **15 domain tables** (plus Alembic's `alembic_version` tracking table) and **81 covering indexes**:

1. `users`: Identity, bcrypt credentials, and profile state.
2. `statements`: Ingested bank statement metadata and in-memory analysis summaries.
3. `financial_accounts`: Verified bank, credit, cash, and placeholder accounts with `opening_balance` (verified balances are computed dynamically).
4. `categories`: System and user-defined transaction categories with display preferences.
5. `transactions`: Normalized financial entries with `Numeric(14, 2)` monetary values, transfer links, and deduplication metadata.
6. `budgets`: Monthly budget limits and warning thresholds.
7. `budget_allocations`: Per-category spending caps linked to monthly budgets.
8. `savings_goals`: Target savings projects, milestones, and target completion dates.
9. `savings_contributions`: Sinking fund deposits and withdrawals.
10. `recurring_payments`: Auto-detected recurring bills, subscriptions, and SIP frequencies.
11. `financial_alerts`: System-generated warnings, threshold notifications, and dismissal state.
12. `ai_conversations`: Multi-turn chat sessions bound to authenticated users.
13. `ai_messages`: Structured conversation history including assistant tool calls and responses.
14. `categorization_rules`: User-defined merchant/description categorization rules learned from overrides.
15. `investments`: Portfolio asset entries (mutual funds, stocks, insurance policies).

---

## AI Copilot Architecture & Security Guardrails

The PaisaClarity AI Copilot is built on deterministic tool-calling rather than unstructured text prompting:

- **Server-Side Identity Binding**: When a user asks a question, the server binds `user_id = current_user.id`. The LLM has zero capability to choose, inspect, or override the target user.
- **Strictly Typed Tool Calling**: 12 deterministic tools execute SQL queries via SQLAlchemy ORM (e.g., `get_spending_summary`, `get_category_breakdown`, `get_budget_status`, `get_spending_forecast`).
- **Mathematical Accuracy**: Calculations are executed with Python `Decimal` in backend services. The LLM only receives exact calculated numbers to summarize in natural language.
- **Production Guard**: In production (`ENVIRONMENT=production`), the application strictly prohibits `MockLLMProvider` and refuses to start without a valid `GEMINI_API_KEY` or `OPENAI_API_KEY`.

---

## Verification & Test Results

PaisaClarity enforces a multi-tier testing strategy covering unit, integration, migration, security, frontend build, and headless browser tests:

```
========================================================================================
Test Suite                               Scope / Engine                 Result
========================================================================================
Backend Pytest Suite                     179 unit & feature tests       179 / 179 PASSED (84% coverage)
AI Evaluation Suite                      15 synthetic Copilot scenarios   15 / 15 PASSED (100%)
Live Gemini Copilot Verification         All 12 AI tools (REST + DB)    12 / 12 PASSED (is_mock=false)
PostgreSQL Integration Tests             PostgreSQL 18.6 disposable     10 / 10 PASSED (0 drift)
Playwright Browser E2E Suite             Chromium Headless (full UI)    2 / 2 suites PASSED (0 page errors)
Frontend Unit & API Client Tests         Node test runner               17 / 17 PASSED
Frontend Code Quality                    ESLint                         0 errors, 0 warnings
Frontend Dependency Audit                npm audit / --omit=dev         0 vulnerabilities
Backend Dependency Audit (pip-audit)     Python 3.11.15 (prod & dev)    0 vulnerabilities
Frontend Production Build                Vite 8 / Rolldown              PASSED (dist/favicon.svg emitted)
Alembic Migration Consistency            Clean & Populated Upgrade      PASSED (diff = 0)
Git Secrets Inspection                   No tracked .env or credentials PASSED
========================================================================================
```

*Note on Benchmarks & Live Verification*: Backend automated tests execute against SQLite in-memory databases (`179 passed`, `84%` statement coverage across `8,414` statements), AI Copilot synthetic evaluations (`15/15` passed via `backend/ai/eval_dataset.py`), and a disposable PostgreSQL `18.6` cluster (`10/10` passed, `0` schema drift) using `MockLLMProvider` and mocked HTTP transports. Live external **Google Gemini (`GeminiProvider`, defaulting to `gemini-flash-lite-latest`)** verification passed across **all 12 / 12 financial tools** (including `get_recurring_payments` status mapping, multi-tool reasoning, and conversation persistence) against the isolated local PostgreSQL `18.6` demo ledger (`is_mock: false`). Complete verification details (including responsiveness across 5 viewports, WCAG 2.2 AA accessibility checks, performance metrics, and `npm audit fix` remediation) are documented in [docs/final-product-verification.md](docs/final-product-verification.md). Live external **OpenAI** API calls (`OpenAICompatibleProvider`), production Render/Vercel deployments, and production Supabase migrations have not been executed.

---

## Local Development Setup

### Prerequisites
- Python 3.11+
- Node.js 22 LTS & npm
- PostgreSQL 15+ (optional; SQLite fallback enabled for zero-config local development)

### 1. Backend Setup
```bash
# Clone the repository
git clone https://github.com/Rushalishahh/PaisaClarity.git
cd PaisaClarity/backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install production dependencies (includes reportlab, httpx, and security floor constraints)
pip install -r requirements.txt
# Install optional development & test dependencies (pytest, pytest-cov, pikepdf)
pip install -r requirements-dev.txt

# Copy environment configuration
cp .env.example .env

# Run database migrations (or let auto-create handle local SQLite)
alembic upgrade head

# Start backend server
uvicorn main:app --reload --port 8000
```
Backend will be live at `http://localhost:8000` (API docs at `http://localhost:8000/docs`).

### 2. Frontend Setup
```bash
cd ../frontend-react

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Run development server
npm run dev
```
Frontend will be live at `http://localhost:5173`.

### 3. Running Test Suites
```bash
# Backend pytest suite (from backend/)
cd backend
python -m pytest -q

# PostgreSQL integration suite (run from repo root; requires local Postgres binaries/service)
cd ..
python backend/scripts/test_postgresql_integration.py

# Frontend lint, unit tests, and production build
cd frontend-react
npm run lint
npm test
npm run build

# Playwright browser end-to-end suite (requires local backend & frontend running)
npx playwright test --workers=1
```

---

## Environment Variable Reference

### Backend (`backend/.env`)
| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `ENVIRONMENT` | Runtime environment (`development`, `test`, `production`) | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/finance` |
| `SECRET_KEY` | JWT signing secret (min 32 characters in production) | Random 64-char hex string |
| `ALLOWED_ORIGINS` | Permitted CORS frontend origins | `http://localhost:5173` |
| `AUTO_CREATE_TABLES` | Auto-run DDL on startup (`false` in strict prod) | `true` |
| `DB_POOL_SIZE` | SQLAlchemy connection pool size | `10` |
| `DB_MAX_OVERFLOW` | SQLAlchemy maximum overflow connections | `20` |
| `DB_POOL_RECYCLE` | Stale connection recycling period (seconds) | `300` |
| `GEMINI_API_KEY` | Google Gemini API key for AI Copilot (store in gitignored `backend/.env`, never `.env.example`) | Optional in dev, required in prod (unless `OPENAI_API_KEY` set) |
| `GEMINI_MODEL` | Google Gemini model ID for `GeminiProvider` | `gemini-flash-lite-latest` |
| `OPENAI_API_KEY` | OpenAI-compatible API key for AI Copilot | Optional unless `GEMINI_API_KEY` unset |
| `OPENAI_MODEL` | OpenAI model ID for `OpenAICompatibleProvider` | `gpt-4o-mini` |
| `MOCK_AI` | Deterministic offline `MockLLMProvider` (`true` / `false`; prohibited in prod) | `false` |
| `RATE_LIMIT_AI_CHAT` | Throttling limit for AI Copilot | `15/minute` |
| `WEB_CONCURRENCY` | Uvicorn worker count (`1` required for in-memory SlowAPI) | `1` |
| `TRUST_PROXY_HEADERS` | Opt-in forwarding header inspection (`false` default; not auto-enabled on Render) | `false` |
| `TRUSTED_PROXY_IPS` | Comma-separated trusted proxy IPs/CIDRs (required when `TRUST_PROXY_HEADERS=true`; empty fails closed) | `""` (empty) |
| `FORWARDED_ALLOW_IPS` | Uvicorn `ProxyHeadersMiddleware` peer allowlist (empty by default so `scope["client"]` is not rewritten) | `""` (empty) |
| `PROXY_HEADER_ORDER` | Optional edge headers (set only when upstream proxy strips client copies) | `""` (empty) |
| `TRUSTED_PROXY_HOPS` | Trusted reverse-proxy hop count from right of `X-Forwarded-For` | `1` |

### Frontend (`frontend-react/.env`)
| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:8000` |
| `VITE_API_BASE_URL` | Alternate alias for backend API URL | `http://localhost:8000` |

---

## Production Deployment Architecture

```
[User Browser]
      │
      ▼
[Vercel Frontend] (React 19 SPA, Global CDN, SPA Rewrites via vercel.json)
      │ HTTPS (JWT)
      ▼
[Render API Service] (FastAPI, Python 3.11, Uvicorn, SlowAPI Rate Limiting)
      │ Pooled SQL (SSL required)
      ▼
[Supabase Managed PostgreSQL] (15 Tables, 81 Indexes, Exact Decimal Precision)
```

- **Deployment Runbook**: Detailed migration, verification, and rollback steps in [docs/deployment-runbook.md](docs/deployment-runbook.md).
- **Security Audit**: OWASP security review and vulnerability mitigations in [docs/security-audit.md](docs/security-audit.md).
- **Release Readiness & Final Verification**: Detailed Staging & Checkpoint C QA results in [docs/release-readiness.md](docs/release-readiness.md) and [docs/final-product-verification.md](docs/final-product-verification.md).
- **Manual Testing Walkthrough**: End-to-end local testing playbook using synthetic data in [docs/manual-feature-testing-guide.md](docs/manual-feature-testing-guide.md).

---

## Known Limitations & Roadmap

### Known Limitations
- **Indian Banking Formats**: While statement parsing supports standard CSV, Excel, and structured PDF layouts from major Indian banks (HDFC, SBI, ICICI, Axis), scanned image-based statements without text layers require OCR preprocessing.
- **Live Market Data**: Mutual fund NAV lookups depend on the public AMFI service (`mfapi.in`); temporary third-party API rate limits or latency may delay live valuation updates.

### Planned Enhancements
- Integration of Tesseract OCR for physical scanned bank slips.
- Direct account aggregation via Account Aggregator (RBI AA framework) APIs.
- Multi-currency ledger support (USD, EUR, GBP) alongside INR.
- WebPush browser notifications for immediate budget threshold alerts.

---

## License

No repository `LICENSE` file has been added yet. Licensing terms are pending repository owner selection.
