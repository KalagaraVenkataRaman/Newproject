# Deployment guide

Free-tier setup: **GitHub** (code + CI) → **Supabase** (accounts, database) → **Render** (backend) → **Vercel** (frontend).
Order matters: each step needs a URL or key from the one before.

```
GitHub repo ──push──▶ GitHub Actions (tests)
     │
     ├──auto-deploy──▶ Render: FastAPI   ──▶ Supabase Postgres + Auth
     └──auto-deploy──▶ Vercel: Next.js   ──calls──▶ Render API
```


## Option B — everything on Vercel (alternative)

| Part | Vercel project | Root directory | Notes |
|---|---|---|---|
| Website | `agrismart-ai` | `frontend` | `NEXT_PUBLIC_API_URL` = backend URL below |
| Backend | `agrismart-api` | repo root (`.`) | Served by `api/index.py` + `vercel.json`; Python deps from root `requirements.txt` |
| Database | Neon Postgres (Vercel → Storage → Neon, connected to `agrismart-api`) | — | Injects `DATABASE_URL` automatically |

Backend environment variables: `AUTH_PROVIDER=local`, `ENVIRONMENT=production`, `JWT_SECRET` (random, sensitive),
`CORS_ORIGINS` and `FRONTEND_URL` = the website URL. Tables and the 15 crops are created automatically on first start.
Proxy-aware rate limiting is switched on automatically on Vercel.

Limitation of local auth: there is no email service, so "Forgot password" links appear only in the backend's
runtime logs (Vercel → agrismart-api → Logs). Switch to Supabase Auth (Option A) for real reset emails.


## Option C — backend on Railway (CURRENT LIVE SETUP)

Live: website https://agrismart-ai-weld.vercel.app → backend https://agrismart-api-production-fd09b2f7.up.railway.app
(Railway project `agrismart-ai`: services `agrismart-api` + `Postgres`).

`railway.json` (repo root) tells Railway how to build and start the backend; deploy the **repo root**
(do not set a Root Directory — the backend needs `requirements.txt` and `ai-model/` from the root).

1. railway.com → **New Project → Deploy from GitHub repo** → `KalagaraVenkataRaman/Newproject`.
2. In the same project: **+ Create → Database → PostgreSQL**.
3. Backend service → **Variables**:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference to the Railway database) |
| `AUTH_PROVIDER` | `local` |
| `ENVIRONMENT` | `production` |
| `JWT_SECRET` | long random string (`python -c "import secrets;print(secrets.token_urlsafe(48))"`) |
| `TRUST_PROXY_HEADERS` | `true` |
| `CORS_ORIGINS` | `https://agrismart-ai-weld.vercel.app` |
| `FRONTEND_URL` | `https://agrismart-ai-weld.vercel.app` |

4. Backend service → **Settings → Networking → Generate Domain** → note the `https://…up.railway.app` URL.
5. Vercel → project `agrismart-ai` → set `NEXT_PUBLIC_API_URL` to that URL → **Redeploy**.

Health check: `https://<your-service>.up.railway.app/api/health` should show `"database":"ok"`.
Free-plan services sleep when idle; the first request after a pause is slower.

## Option A — Supabase + Render + Vercel

## 1. GitHub
1. Push this repository (see README).
2. **Settings → Branches → Add rule** for `main`: require the CI checks *Backend API + database*, *AI pipeline*, *Frontend build* and *End-to-end* to pass before merging.
3. Dependabot (`.github/dependabot.yml`) opens weekly update PRs automatically.

## 2. Supabase (accounts + database)
1. Create a project at supabase.com — choose region **Mumbai (ap-south-1)**.
2. **SQL Editor** → run `database/migrations/001_initial_schema.sql`, then `002_seed_crops.sql`.
3. **Authentication → URL Configuration**: Site URL = your Vercel URL (step 4); add `https://<vercel-url>/reset-password` and `https://<vercel-url>/login` to Redirect URLs.
4. Collect these values:

| Value | Where in Supabase |
|---|---|
| `SUPABASE_URL` | Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Project Settings → API → anon public key |
| `SUPABASE_JWT_SECRET` | Project Settings → API → JWT Secret |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → service_role key (**server only**) |
| `DATABASE_URL` | Connect → Session pooler → URI (insert your DB password) |

## 3. Render (backend)
1. render.com → **New → Blueprint** → select the GitHub repo. `render.yaml` sets up the service.
2. Fill in the values Render asks for (from step 2). For `CORS_ORIGINS` and `FRONTEND_URL` use your Vercel URL — if you don't have it yet, enter a placeholder and update after step 4.
3. After deploy, open `https://<your-service>.onrender.com/api/health` → should return `"status":"ok"` and `"auth_provider":"supabase"`.

Notes: the free plan sleeps after 15 minutes idle (first request then takes ~30–60 s). Interactive API docs are turned off in production.

## 4. Vercel (frontend)
1. vercel.com → **Add New → Project** → import the GitHub repo.
2. **Root Directory: `frontend`** (framework auto-detected as Next.js).
3. Environment variables:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://<your-service>.onrender.com` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |

4. Deploy. Then go back to Render and set `CORS_ORIGINS` / `FRONTEND_URL` to the Vercel URL, and to Supabase step 2.3.

## 5. First admin
Sign up through the website, then in the Supabase SQL editor:
```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```
Users can never change their own role through the API — a database trigger blocks it.

## 6. Before real farmers use it
- Replace `support@agrismart.example` on the landing page with a real address.
- Open-Meteo weather is free for **non-commercial** use only; for a commercial launch take their paid plan or switch `WEATHER_PROVIDER_URL` / `backend/app/services/weather.py` to another provider.
- AI detection stays "not available" until a model passes Phase 5 validation — this is intended.

## Testing the database locally
```bash
PGHOST=localhost PGUSER=postgres ./database/tests/run_tests.sh
```
