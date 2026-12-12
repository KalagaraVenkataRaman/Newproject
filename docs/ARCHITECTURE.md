# AgriSmart AI — Architecture

## 1. System overview

```
┌──────────────────────┐        HTTPS/JSON         ┌───────────────────────────┐
│  Next.js frontend    │ ────────────────────────▶ │  FastAPI backend (Render) │
│  (Vercel)            │   Bearer <Supabase JWT>   │                           │
│                      │                           │  api/ ─ routes             │
│  • Supabase Auth JS  │                           │  core/ ─ config, security  │
│    (login, session)  │                           │  services/ ─ business      │
│  • Calls backend for │                           │  ml/ ─ inference service   │
│    everything else   │                           └─────┬───────────┬─────────┘
└─────────┬────────────┘                                 │           │
          │ auth only                                    │ SQL       │ load weights
          ▼                                              ▼           ▼
┌──────────────────────────────────────────┐   ┌──────────────────────────────┐
│ Supabase                                 │   │ Model registry               │
│  • Auth (email/password, reset)          │   │  ai-model/models/<version>/  │
│  • Postgres + Row Level Security         │◀──│   model.onnx                  │
│  • Storage bucket `crop-images` (private)│   │   metadata.json               │
└──────────────────────────────────────────┘   └──────────────────────────────┘
                                                 ▲
                                                 │ export
                                       ┌─────────┴──────────┐
                                       │ ai-model/ training │  (offline, GPU)
                                       └────────────────────┘
```

**Key decisions**

| Decision | Choice | Why |
|---|---|---|
| Auth provider | Supabase Auth | Email sign-up, password reset and JWTs out of the box; no custom password storage. |
| Who talks to Postgres | Backend (service role) for writes that need validation; RLS still enforced for every direct client query | Defence in depth: even if the frontend queries Supabase directly, users only see their own rows. |
| Backend JWT validation | Verify Supabase JWT (HS256 with `SUPABASE_JWT_SECRET`) on every protected route | One identity across frontend and backend. |
| Inference runtime | Export PyTorch → ONNX, serve with `onnxruntime` on CPU | Render free/standard instances have no GPU; ONNX on CPU is small and fast for MobileNet/EfficientNet-B0. |
| Model granularity | One **crop gate** model + one **disease model per crop** (pluggable registry) | Adding a crop = train a new disease model + add a registry entry. No app redesign. |
| Images | Private Supabase Storage bucket, path `<user_id>/<report_id>.<ext>`; served via short-lived signed URLs | Privacy-aware storage; EXIF stripped before upload. |
| i18n | `next-intl`-style message files (`en`, `hi`, `te`) | Static UI strings translated by humans; dynamic reports via translation API. |

## 2. Inference pipeline (Phase 4/5)

```
upload ─▶ validate (MIME sniff, ≤8 MB, ≤4096 px, decodable)
       ─▶ quality check (blur via Laplacian variance, exposure, min size)
       ─▶ plant gate   (is this a plant leaf/fruit? out-of-distribution score)
       ─▶ crop id      (user-selected, or crop classifier if confident)
       ─▶ preprocess   (resize 224, normalize — values from metadata.json)
       ─▶ disease model for that crop
       ─▶ temperature-scaled softmax  → calibrated probabilities
       ─▶ decision:
            top1 ≥ τ_confident  and  margin ≥ m   → "likely"
            τ_uncertain ≤ top1 < τ_confident       → "possible — retake / consult"
            otherwise / OOD                       → "unsure — retake or ask expert"
       ─▶ store report + top-k predictions + model_version_id
```

Thresholds τ and temperature T are **fitted on the validation set** and stored in `metadata.json`; they are never hand-picked. The UI wording always says "possible disease", never "diagnosis confirmed".

## 3. Supported crops vs. supported diseases

The brief lists 15 crops. Public, properly licensed data does **not** cover all of them equally:

| Coverage tier | Crops | Data source (to verify licence in Phase 5) |
|---|---|---|
| Good (PlantVillage, CC BY-SA 3.0 / CC0 variants) | Tomato, Potato, Maize, Grapes | PlantVillage |
| Partial (smaller public sets) | Rice, Wheat, Cotton, Mango, Banana, Chilli, Sugarcane, Groundnut, Soybean | Various Kaggle/Mendeley/academic sets — each to be licence-checked |
| Weak / none yet | Papaya, Onion | Needs field data collection |

Rule enforced in code: a crop shows in the detection dropdown as **"AI detection available"** only if a model version with validated metrics exists for it in `model_versions`. Other crops still get library pages and expert-consultation, but no AI prediction. This prevents claiming support we don't have.

PlantVillage images are lab photos on plain backgrounds; accuracy on real field photos will be much lower. Phase 5 includes a held-out **field-image test set** before anything is labelled production-ready.

## 4. Data model

See `database/schema.sql`. Summary:

```
auth.users (Supabase)
   │1
   ├──1 profiles ─────────── role: farmer | expert | admin
   │      └──1 farmer_profiles (location, language, interests)
   │      └──1 expert_profiles (qualification, verified)
   ├──* diagnosis_reports ──* diagnosis_predictions ──▶ diseases
   │          │                                            ▲
   │          └──▶ crops ◀── diseases ── disease_symptoms   │
   │          └──▶ model_versions          └── treatment_guides
   ├──* notifications
   ├──* feedback ──▶ diagnosis_reports (optional)
   ├──* consultations ──▶ expert_profiles, diagnosis_reports
   └──* weather_records (cached per location)
```

The brief's `users` table is Supabase's `auth.users`; app-level user data lives in `public.profiles` (1:1, created by trigger on sign-up). This avoids duplicating credentials.

## 5. Security model

- **RLS on every public table.** Farmers read/write only their own reports, predictions, notifications, feedback, consultations. Reference tables (crops, diseases, guides) are public-read, admin-write.
- **Admin check** via `public.is_admin()` (SECURITY DEFINER, reads `profiles.role`). Users cannot change their own role — a trigger blocks it.
- **Backend**: JWT verification, Pydantic validation, rate limiting (slowapi), upload size cap, MIME sniffing (not trusting file extension), CORS allow-list, structured error responses with no stack traces in production.
- **Secrets** only in env vars. The frontend gets only the Supabase anon key and the public API URL.

## 6. Frontend structure

```
frontend/
  app/                     routes (App Router)
    (marketing)/           landing, about, contact          ← Phase 2
    (auth)/                login, register, reset           ← Phase 2
    (app)/                 dashboard, detect, history, ...  ← Phase 2+
    design/                living style guide (Phase 1)
  components/
    brand/                 Logo
    layout/                Navbar, Footer, AppSidebar, Container
    ui/                    Button, Card, Badge, Input, Alert, Skeleton, EmptyState, ...
  lib/                     utils, constants (crop list, nav)
  services/                API client
  types/                   shared TS types mirroring backend schemas
  hooks/                   useApi etc.
```

## 7. Phase plan and exit criteria

Each phase ends with: files listed, functionality explained, tests run and passing, remaining work identified.
