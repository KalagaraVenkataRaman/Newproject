# AgriSmart AI — API

Base URL: `http://localhost:8000` (local). Interactive docs: `/docs` (Swagger), `/redoc` — disabled when `ENVIRONMENT=production`.

All errors use one envelope:
```json
{ "error": { "code": "invalid_token", "message": "Invalid authentication token.", "details": null } }
```

Authenticated routes need `Authorization: Bearer <Supabase access token>`.

## Implemented

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | — | `{status, version, environment, auth_provider}` |
| POST | `/api/auth/register` | — | `{email, password, full_name, preferred_language}` → token (or `requires_email_confirmation` on Supabase). Rate-limited. |
| POST | `/api/auth/login` | — | `{email, password}` → token. 5 wrong attempts locks the account for 15 min (local mode). |
| POST | `/api/auth/forgot-password` | — | Always 202 (never reveals whether an account exists). |
| POST | `/api/auth/reset-password` | — | `{token, password}`. Tokens are single-use, 30 min, stored hashed. |
| GET | `/api/auth/me` | ✅ | Profile + farmer details + `profile_completion` |
| PATCH | `/api/auth/me` | ✅ | Update name, phone, location (incl. GPS), language, farm size, crops. Role can't be changed here. |
| GET | `/api/dashboard` | ✅ | Real counts: reports total/this month, by status, by crop, recent, notifications, AI-ready crops |
| GET | `/api/notifications` | ✅ | Latest 50 |
| POST | `/api/notifications/{id}/read` · `/read-all` | ✅ | Own notifications only (404 for others') |
| GET | `/api/crops` · `/api/crops/{slug}` | — | 15 crops with `ai_detection_available` from the model registry |
| GET | `/api/weather?lat&lon` | ✅ | Current conditions, 5-day outlook, spray/irrigation advice (never disease predictions). Cached 30 min. |
| POST | `/api/detect` | ✅ | Multipart `image` + `crop_slug`. Checks real file type (magic bytes), size ≤ 8 MB, and photo quality. Returns `rejected` (with reasons), `completed` with a structured `analysis` (experimental Gemini vision analysis when `GEMINI_API_KEY` is set; qualitative likelihood only, doses filtered, fixed spraying-safety text, in the farmer's language) and saves a report, or `model_unavailable`. Photos are not stored. Rate-limited 10/min. |

## Planned

| Phase | Endpoints |
|---|---|
| 3 | `GET /api/diagnoses`, `GET/DELETE /api/diagnoses/{id}`, `GET /api/diseases[/{id}]`, `GET /api/admin/dashboard`, `GET /api/admin/users`, `POST /api/admin/crops`, `POST /api/admin/diseases` |
| 4 | `/api/detect` runs real inference and saves reports |
| 7 | `POST /api/assistant/chat` |
