# AgriSmart AI

[![CI](https://github.com/KalagaraVenkataRaman/Newproject/actions/workflows/ci.yml/badge.svg)](https://github.com/KalagaraVenkataRaman/Newproject/actions/workflows/ci.yml)

**Smart Farming. Healthy Crops. Better Future.**

**Live:** https://agrismart-ai-weld.vercel.app (website on Vercel · API on Railway · Postgres on Railway)

AI-powered farming assistant for Indian farmers: crop disease detection from photos, weather-based spray and irrigation advice, and crop guidance in English, Hindi and Telugu. Built with Next.js, FastAPI and Supabase.

AgriSmart AI is a web platform that helps farmers in India identify crop diseases from photos, understand crop health, get grounded treatment guidance, and plan farm work around the weather. It supports English, Hindi and Telugu.

> **Disclaimer:** AI diagnoses are preliminary. Confirm important crop-management decisions (especially pesticide use) with a qualified agricultural officer or your local Krishi Vigyan Kendra (KVK).

## Build status

| Phase | Scope | Status |
|---|---|---|
| 1 | Architecture, folder structure, database design, UI foundation | ✅ Done |
| 2 | Landing page, registration, login, dashboard — frontend ↔ backend connected | ✅ Done |
| 3 | Remaining backend APIs (diagnosis history, diseases, admin) | ⏳ Next |
| 4 | Image upload + inference integration | Planned |
| 5 | Model training + evaluation | Planned |
| 6 | Diagnosis reports + treatment library | Planned |
| 7 | Weather, multilingual assistant, soil tools | Planned |
| 8 | Admin dashboard, security hardening, tests | Planned |
| 9 | Deployment + production docs | Planned |

## Repository layout

```
agrismart-ai/
├── frontend/      Next.js 15 (App Router) + TypeScript + Tailwind
├── backend/       FastAPI REST API (Python 3.11+)
├── ai-model/      Training, evaluation and inference pipeline (PyTorch)
├── database/      Supabase PostgreSQL schema + migrations (with RLS)
└── docs/          Architecture, API, deployment, model card
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full design.

## Running locally

### Prerequisites
- Node.js 20+
- Python 3.11+
- Nothing else for local development. A Supabase project is only needed when you switch `AUTH_PROVIDER=supabase` (real emails for sign-up confirmation and password reset).

Start the **backend first**, then the frontend, then open http://localhost:3000 and create an account.

### Frontend
```bash
cd frontend
cp .env.example .env.local      # fill in values
npm install
npm run dev                     # http://localhost:3000
```

### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # fill in values
uvicorn main:app --reload       # http://localhost:8000/docs
pytest                          # run tests
```

### Database
- **Local (default):** nothing to do. The backend creates `backend/agrismart.db` (SQLite) and seeds the 15 crops on first start.
- **Supabase:** in the SQL Editor run `database/migrations/001_initial_schema.sql` then `002_seed_crops.sql`, and set
  `AUTH_PROVIDER=supabase`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` in `backend/.env`.
  Same code, no frontend changes.

### Tests
```bash
cd backend && pytest                          # 26 API tests (auth, isolation, uploads, weather, Supabase provider; 1 runs only with PG_TEST_URL)
cd ai-model && pytest tests                   # 14 model-pipeline tests
PGHOST=... ./database/tests/run_tests.sh      # RLS policy tests on Postgres
# full browser test: see tests/e2e/README.md
```

## External services and credentials

| Service | Used for | Env var(s) | Needed from |
|---|---|---|---|
| Supabase (optional locally) | Auth emails, Postgres, image storage | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `DATABASE_URL` | When going live |
| Open-Meteo | Weather (no key needed). Free for non-commercial use; commercial use needs their paid plan or another provider | `WEATHER_PROVIDER_URL` | Now |
| Translation / TTS (e.g. Google Cloud, Bhashini) | Telugu/Hindi reports and voice | `TRANSLATE_API_KEY`, `TTS_API_KEY` | Phase 7 |
| LLM API (optional) | Conversational assistant | `LLM_API_KEY` | Phase 7 |

Never commit real keys. Only `.env.example` files are tracked.
