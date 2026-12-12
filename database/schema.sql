-- AgriSmart AI — full reference schema (concatenation of migrations/*.sql).
-- Prefer running the numbered migrations in order.

-- =====================================================================
-- AgriSmart AI — 001 initial schema
-- Target: Supabase PostgreSQL (15+). Run in the Supabase SQL editor.
-- Identity lives in auth.users (managed by Supabase Auth).
-- =====================================================================

create extension if not exists "pgcrypto";   -- gen_random_uuid()
create extension if not exists "citext";

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
do $$ begin
  create type user_role            as enum ('farmer', 'expert', 'admin');
  create type app_language         as enum ('en', 'hi', 'te');
  create type report_status        as enum ('processing', 'completed', 'uncertain', 'rejected', 'failed');
  create type confidence_band      as enum ('likely', 'possible', 'unsure');
  create type consultation_status  as enum ('requested', 'accepted', 'answered', 'closed', 'cancelled');
  create type notification_kind    as enum ('diagnosis', 'weather', 'consultation', 'system', 'tip');
  create type feedback_kind        as enum ('prediction_correct', 'prediction_wrong', 'bug', 'suggestion', 'other');
  create type model_stage          as enum ('experimental', 'staging', 'production', 'retired');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- profiles (1:1 with auth.users) — the brief's "users" table
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       citext unique,
  full_name   text check (char_length(full_name) <= 120),
  role        user_role not null default 'farmer',
  is_active   boolean   not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_profiles_role on public.profiles(role);

-- is_admin(): SECURITY DEFINER so policies can call it without recursion.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  );
$$;

create or replace function public.is_expert()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('expert', 'admin') and is_active
  );
$$;

-- Block non-admins from changing role / is_active on their own row.
create or replace function public.protect_profile_privileges()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for SQL-editor / service-role sessions (trusted);
  -- any end-user JWT session must belong to an admin.
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only administrators can change role or active status';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- farmer_profiles
-- ---------------------------------------------------------------------
create table if not exists public.farmer_profiles (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null unique references public.profiles(id) on delete cascade,
  phone               text check (phone ~ '^\+?[0-9 ]{7,16}$'),
  village             text,
  district            text,
  state               text,
  pincode             text check (pincode ~ '^[1-9][0-9]{5}$'),
  latitude            numeric(8,5) check (latitude  between -90  and 90),
  longitude           numeric(8,5) check (longitude between -180 and 180),
  preferred_language  app_language not null default 'en',
  farm_size_acres     numeric(8,2) check (farm_size_acres >= 0),
  farming_interests   text[] not null default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- expert_profiles
-- ---------------------------------------------------------------------
create table if not exists public.expert_profiles (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.profiles(id) on delete cascade,
  qualification   text not null,
  organization    text,
  specializations text[] not null default '{}',
  languages       app_language[] not null default '{en}',
  is_verified     boolean not null default false,
  bio             text check (char_length(bio) <= 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- crops (reference data)
-- ---------------------------------------------------------------------
create table if not exists public.crops (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en            text not null,
  name_hi            text,
  name_te            text,
  scientific_name    text,
  description        text,
  suitable_soil      text,
  climate            text,
  water_requirement  text,
  growth_stages      jsonb not null default '[]'::jsonb,  -- [{stage, days_from, days_to, notes}]
  nutrient_needs     text,
  harvesting         text,
  image_url          text,
  is_active          boolean not null default true,
  sources            jsonb not null default '[]'::jsonb,  -- [{title, url, publisher}]
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- diseases
-- ---------------------------------------------------------------------
create table if not exists public.diseases (
  id                uuid primary key default gen_random_uuid(),
  crop_id           uuid not null references public.crops(id) on delete cascade,
  slug              text not null,
  model_label       text,          -- exact class label used by the model, e.g. "tomato__early_blight"
  name_en           text not null,
  name_hi           text,
  name_te           text,
  pathogen          text,
  pathogen_type     text check (pathogen_type in ('fungal','bacterial','viral','pest','nutrient','abiotic','healthy','other')),
  overview          text,
  causes            text,
  favourable_conditions text,
  is_healthy_class  boolean not null default false,
  sources           jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (crop_id, slug),
  unique (model_label)
);
create index if not exists idx_diseases_crop on public.diseases(crop_id);

create table if not exists public.disease_symptoms (
  id           uuid primary key default gen_random_uuid(),
  disease_id   uuid not null references public.diseases(id) on delete cascade,
  plant_part   text check (plant_part in ('leaf','stem','fruit','root','flower','whole_plant','other')),
  description  text not null,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists idx_symptoms_disease on public.disease_symptoms(disease_id);

-- Treatment guidance must cite a source. No invented doses: dosage text is
-- only allowed together with a label/registration reference.
create table if not exists public.treatment_guides (
  id                  uuid primary key default gen_random_uuid(),
  disease_id          uuid not null references public.diseases(id) on delete cascade,
  category            text not null check (category in ('cultural','biological','mechanical','chemical','prevention','monitoring')),
  title               text not null,
  guidance            text not null,
  chemical_note       text,            -- e.g. "Use only CIB&RC-registered products per label"
  label_reference     text,            -- registration / label URL when chemical specifics are given
  source_title        text not null,
  source_url          text,
  language            app_language not null default 'en',
  is_published        boolean not null default false,
  reviewed_by         uuid references public.profiles(id) on delete set null,
  reviewed_at         timestamptz,
  sort_order          int not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chemical_needs_label check (category <> 'chemical' or chemical_note is not null)
);
create index if not exists idx_treatments_disease on public.treatment_guides(disease_id, category);

-- ---------------------------------------------------------------------
-- model_versions (model registry)
-- ---------------------------------------------------------------------
create table if not exists public.model_versions (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,           -- e.g. "tomato-disease"
  version          text not null,           -- semver e.g. "1.0.0"
  crop_id          uuid references public.crops(id) on delete set null,  -- null = crop-gate / multi-crop
  architecture     text not null,           -- e.g. "efficientnet_b0"
  input_size       int  not null default 224,
  labels           jsonb not null,          -- ordered class labels
  metrics          jsonb not null default '{}'::jsonb, -- accuracy, macro_f1, per_class, field_test...
  calibration      jsonb not null default '{}'::jsonb, -- {temperature, tau_confident, tau_uncertain, margin}
  training_datasets jsonb not null default '[]'::jsonb, -- [{name, license, url, n_images}]
  limitations      text,
  artifact_uri     text not null,
  stage            model_stage not null default 'experimental',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (name, version)
);
-- Only one production model per crop (null crop treated as its own group).
create unique index if not exists uq_model_production_per_crop
  on public.model_versions (coalesce(crop_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where stage = 'production';

-- ---------------------------------------------------------------------
-- diagnosis_reports + predictions
-- ---------------------------------------------------------------------
create table if not exists public.diagnosis_reports (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  crop_id            uuid references public.crops(id) on delete set null,
  crop_selected_by   text not null default 'user' check (crop_selected_by in ('user','model')),
  model_version_id   uuid references public.model_versions(id) on delete set null,
  image_path         text not null,      -- storage path, never a public URL
  image_width        int,
  image_height       int,
  image_quality      jsonb not null default '{}'::jsonb,  -- {blur_score, brightness, passed}
  status             report_status not null default 'processing',
  confidence_band    confidence_band,
  top_disease_id     uuid references public.diseases(id) on delete set null,
  top_confidence     numeric(5,4) check (top_confidence between 0 and 1),
  message            text,               -- user-facing explanation, e.g. why rejected
  notes              text check (char_length(notes) <= 2000),
  inference_ms       int,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists idx_reports_user_created on public.diagnosis_reports(user_id, created_at desc);
create index if not exists idx_reports_user_crop    on public.diagnosis_reports(user_id, crop_id);
create index if not exists idx_reports_status       on public.diagnosis_reports(status);

create table if not exists public.diagnosis_predictions (
  id             uuid primary key default gen_random_uuid(),
  report_id      uuid not null references public.diagnosis_reports(id) on delete cascade,
  disease_id     uuid references public.diseases(id) on delete set null,
  model_label    text not null,
  probability    numeric(5,4) not null check (probability between 0 and 1),
  rank           smallint not null check (rank between 1 and 10),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (report_id, rank)
);
create index if not exists idx_predictions_report on public.diagnosis_predictions(report_id);

-- ---------------------------------------------------------------------
-- weather_records (cache, keyed by rounded location)
-- ---------------------------------------------------------------------
create table if not exists public.weather_records (
  id            uuid primary key default gen_random_uuid(),
  latitude      numeric(6,2) not null,
  longitude     numeric(6,2) not null,
  provider      text not null,
  fetched_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  payload       jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_weather_loc on public.weather_records(latitude, longitude, fetched_at desc);

-- ---------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        notification_kind not null,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_notifications_user_unread
  on public.notifications(user_id, created_at desc) where read_at is null;

-- ---------------------------------------------------------------------
-- feedback
-- ---------------------------------------------------------------------
create table if not exists public.feedback (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  report_id          uuid references public.diagnosis_reports(id) on delete set null,
  kind               feedback_kind not null,
  rating             smallint check (rating between 1 and 5),
  correct_disease_id uuid references public.diseases(id) on delete set null,
  message            text check (char_length(message) <= 2000),
  is_resolved        boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists idx_feedback_user   on public.feedback(user_id);
create index if not exists idx_feedback_report on public.feedback(report_id);

-- ---------------------------------------------------------------------
-- consultations
-- ---------------------------------------------------------------------
create table if not exists public.consultations (
  id               uuid primary key default gen_random_uuid(),
  farmer_id        uuid not null references public.profiles(id) on delete cascade,
  expert_id        uuid references public.expert_profiles(id) on delete set null,
  report_id        uuid references public.diagnosis_reports(id) on delete set null,
  status           consultation_status not null default 'requested',
  question         text not null check (char_length(question) <= 4000),
  expert_response  text,
  responded_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists idx_consult_farmer on public.consultations(farmer_id, created_at desc);
create index if not exists idx_consult_expert on public.consultations(expert_id, status);

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','farmer_profiles','expert_profiles','crops','diseases','disease_symptoms',
    'treatment_guides','model_versions','diagnosis_reports','diagnosis_predictions',
    'weather_records','notifications','feedback','consultations'
  ] loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$s
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

drop trigger if exists trg_profiles_protect on public.profiles;
create trigger trg_profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- ---------------------------------------------------------------------
-- New-user bootstrap: create profile + farmer_profile on sign-up
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lang app_language := 'en';
begin
  if (new.raw_user_meta_data ->> 'preferred_language') in ('en','hi','te') then
    lang := (new.raw_user_meta_data ->> 'preferred_language')::app_language;
  end if;

  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(new.raw_user_meta_data ->> 'full_name', 120))
  on conflict (id) do nothing;

  insert into public.farmer_profiles (user_id, preferred_language)
  values (new.id, lang)
  on conflict (user_id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles              enable row level security;
alter table public.farmer_profiles       enable row level security;
alter table public.expert_profiles       enable row level security;
alter table public.crops                 enable row level security;
alter table public.diseases              enable row level security;
alter table public.disease_symptoms      enable row level security;
alter table public.treatment_guides      enable row level security;
alter table public.model_versions        enable row level security;
alter table public.diagnosis_reports     enable row level security;
alter table public.diagnosis_predictions enable row level security;
alter table public.weather_records       enable row level security;
alter table public.notifications         enable row level security;
alter table public.feedback              enable row level security;
alter table public.consultations         enable row level security;

-- profiles
create policy "profiles: self read"   on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles: self update" on public.profiles for update using (id = auth.uid() or public.is_admin())
                                                                   with check (id = auth.uid() or public.is_admin());

-- farmer_profiles
create policy "farmer_profiles: self all" on public.farmer_profiles for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- expert_profiles: verified experts are publicly listable; owners manage own; admins all
create policy "expert_profiles: public verified" on public.expert_profiles for select
  using (is_verified or user_id = auth.uid() or public.is_admin());
create policy "expert_profiles: owner write" on public.expert_profiles for insert
  with check (user_id = auth.uid() and is_verified = false);
create policy "expert_profiles: owner update" on public.expert_profiles for update
  using (user_id = auth.uid() or public.is_admin())
  with check ((user_id = auth.uid() and is_verified = false) or public.is_admin());

-- reference data: public read, admin write
create policy "crops: read"    on public.crops for select using (is_active or public.is_admin());
create policy "crops: admin"   on public.crops for all using (public.is_admin()) with check (public.is_admin());
create policy "diseases: read" on public.diseases for select using (true);
create policy "diseases: admin" on public.diseases for all using (public.is_admin()) with check (public.is_admin());
create policy "symptoms: read" on public.disease_symptoms for select using (true);
create policy "symptoms: admin" on public.disease_symptoms for all using (public.is_admin()) with check (public.is_admin());
create policy "treatments: read published" on public.treatment_guides for select using (is_published or public.is_expert());
create policy "treatments: admin" on public.treatment_guides for all using (public.is_admin()) with check (public.is_admin());
create policy "models: read" on public.model_versions for select using (true);
create policy "models: admin" on public.model_versions for all using (public.is_admin()) with check (public.is_admin());

-- diagnosis_reports: owners only (+ admin read; assigned expert read via consultation)
create policy "reports: owner select" on public.diagnosis_reports for select
  using (
    user_id = auth.uid() or public.is_admin()
    or exists (
      select 1 from public.consultations c
      join public.expert_profiles e on e.id = c.expert_id
      where c.report_id = diagnosis_reports.id and e.user_id = auth.uid()
    )
  );
create policy "reports: owner insert" on public.diagnosis_reports for insert with check (user_id = auth.uid());
create policy "reports: owner update" on public.diagnosis_reports for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "reports: owner delete" on public.diagnosis_reports for delete using (user_id = auth.uid() or public.is_admin());

-- predictions inherit report ownership; written by backend (service role bypasses RLS)
create policy "predictions: via report" on public.diagnosis_predictions for select
  using (exists (
    select 1 from public.diagnosis_reports r
    where r.id = report_id and (r.user_id = auth.uid() or public.is_admin())
  ));

-- weather cache: readable by signed-in users; written by backend only
create policy "weather: read" on public.weather_records for select using (auth.role() = 'authenticated');

-- notifications
create policy "notifications: owner read"   on public.notifications for select using (user_id = auth.uid());
create policy "notifications: owner update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: owner delete" on public.notifications for delete using (user_id = auth.uid());

-- feedback
create policy "feedback: owner insert" on public.feedback for insert with check (user_id = auth.uid());
create policy "feedback: owner/admin read" on public.feedback for select using (user_id = auth.uid() or public.is_admin());
create policy "feedback: admin update" on public.feedback for update using (public.is_admin()) with check (public.is_admin());

-- consultations
create policy "consult: farmer insert" on public.consultations for insert with check (farmer_id = auth.uid());
create policy "consult: participants read" on public.consultations for select using (
  farmer_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.expert_profiles e where e.id = expert_id and e.user_id = auth.uid())
);
create policy "consult: participants update" on public.consultations for update using (
  farmer_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.expert_profiles e where e.id = expert_id and e.user_id = auth.uid())
);

-- =====================================================================
-- Storage: private bucket for crop images, folder per user
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crop-images', 'crop-images', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "crop-images: owner read" on storage.objects for select
  using (bucket_id = 'crop-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "crop-images: owner insert" on storage.objects for insert
  with check (bucket_id = 'crop-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "crop-images: owner delete" on storage.objects for delete
  using (bucket_id = 'crop-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- AgriSmart AI — 002 seed: the 15 initial crop categories.
-- Reference data only (names). Agronomic detail and diseases are added
-- in Phase 6 from cited sources (ICAR, state agricultural universities).
-- =====================================================================
insert into public.crops (slug, name_en, name_hi, name_te, scientific_name) values
  ('rice',       'Rice / Paddy', 'धान',       'వరి',          'Oryza sativa'),
  ('tomato',     'Tomato',       'टमाटर',     'టమాటా',        'Solanum lycopersicum'),
  ('chilli',     'Chilli',       'मिर्च',      'మిరప',         'Capsicum annuum'),
  ('cotton',     'Cotton',       'कपास',      'పత్తి',         'Gossypium hirsutum'),
  ('papaya',     'Papaya',       'पपीता',      'బొప్పాయి',      'Carica papaya'),
  ('mango',      'Mango',        'आम',        'మామిడి',        'Mangifera indica'),
  ('banana',     'Banana',       'केला',       'అరటి',         'Musa spp.'),
  ('potato',     'Potato',       'आलू',       'బంగాళాదుంప',   'Solanum tuberosum'),
  ('wheat',      'Wheat',        'गेहूँ',       'గోధుమ',        'Triticum aestivum'),
  ('maize',      'Maize',        'मक्का',      'మొక్కజొన్న',    'Zea mays'),
  ('groundnut',  'Groundnut',    'मूंगफली',    'వేరుశనగ',      'Arachis hypogaea'),
  ('sugarcane',  'Sugarcane',    'गन्ना',      'చెరకు',        'Saccharum officinarum'),
  ('soybean',    'Soybean',      'सोयाबीन',    'సోయాబీన్',     'Glycine max'),
  ('grapes',     'Grapes',       'अंगूर',      'ద్రాక్ష',        'Vitis vinifera'),
  ('onion',      'Onion',        'प्याज',      'ఉల్లిపాయ',      'Allium cepa')
on conflict (slug) do nothing;

-- AgriSmart AI — 003: store the structured analysis result with each report.
alter table public.diagnosis_reports add column if not exists analysis jsonb;
