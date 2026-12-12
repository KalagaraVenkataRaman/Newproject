-- AgriSmart AI — 003: store the structured analysis result with each report.
alter table public.diagnosis_reports add column if not exists analysis jsonb;
