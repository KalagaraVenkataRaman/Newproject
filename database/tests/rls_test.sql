-- RLS behaviour tests. Run after supabase_stub.sql + migrations.
-- Any failed assertion raises an exception and aborts (psql -v ON_ERROR_STOP=1).
\set ON_ERROR_STOP 1

-- Two farmers and one admin sign up (trigger creates profiles).
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'ravi@example.com',  '{"full_name":"Ravi","preferred_language":"te"}'),
  ('22222222-2222-2222-2222-222222222222', 'sita@example.com',  '{"full_name":"Sita","preferred_language":"hi"}'),
  ('33333333-3333-3333-3333-333333333333', 'admin@example.com', '{"full_name":"Admin"}');
update public.profiles set role = 'admin' where id = '33333333-3333-3333-3333-333333333333'; -- superuser bootstrap

do $$ begin
  assert (select count(*) from public.profiles) = 3, 'profiles created by trigger';
  assert (select preferred_language from public.farmer_profiles
          where user_id = '11111111-1111-1111-1111-111111111111') = 'te', 'language from metadata';
  assert (select count(*) from public.crops) = 15, '15 crops seeded';
end $$;

-- Each farmer gets one report (inserted as superuser, like the backend service role).
insert into public.diagnosis_reports (id, user_id, image_path, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '1111/a.jpg', 'completed'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '2222/b.jpg', 'completed');
insert into public.diagnosis_predictions (report_id, model_label, probability, rank) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'tomato__early_blight', 0.81, 1),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'potato__late_blight',  0.77, 1);

-- ---- act as Ravi ----
set role authenticated;
select set_config('request.jwt.claim.sub',  '11111111-1111-1111-1111-111111111111', false);
select set_config('request.jwt.claim.role', 'authenticated', false);

do $$ begin
  assert (select count(*) from public.diagnosis_reports) = 1,     'Ravi sees only his report';
  assert (select count(*) from public.diagnosis_predictions) = 1, 'Ravi sees only his predictions';
  assert (select count(*) from public.profiles) = 1,              'Ravi sees only his profile';
  assert (select count(*) from public.crops) = 15,                'crops are public';
end $$;

-- Ravi cannot delete Sita's report (silently 0 rows).
delete from public.diagnosis_reports where id = 'aaaaaaaa-0000-0000-0000-000000000002';
-- Ravi cannot insert a report for Sita.
do $$ begin
  begin
    insert into public.diagnosis_reports (user_id, image_path) values ('22222222-2222-2222-2222-222222222222', 'x.jpg');
    raise exception 'FAIL: inserted report for another user';
  exception when insufficient_privilege then null; end;
end $$;
-- Ravi cannot promote himself to admin.
do $$ begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: self-promotion allowed';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;
-- Ravi cannot write reference data.
do $$ begin
  begin
    insert into public.crops (slug, name_en) values ('hack', 'Hack');
    raise exception 'FAIL: farmer wrote crops';
  exception when insufficient_privilege then null; end;
end $$;
-- Ravi can delete his own report.
delete from public.diagnosis_reports where id = 'aaaaaaaa-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.diagnosis_reports) = 0, 'Ravi deleted own report';
end $$;
-- Storage: own folder only
do $$ begin
  begin
    insert into storage.objects (bucket_id, name) values ('crop-images', '22222222-2222-2222-2222-222222222222/x.jpg');
    raise exception 'FAIL: wrote into another user folder';
  exception when insufficient_privilege then null; end;
end $$;
insert into storage.objects (bucket_id, name) values ('crop-images', '11111111-1111-1111-1111-111111111111/ok.jpg');

-- ---- act as admin ----
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  assert (select count(*) from public.diagnosis_reports) = 1, 'admin sees remaining report';
  assert (select count(*) from public.profiles) = 3,          'admin sees all profiles';
end $$;
insert into public.crops (slug, name_en) values ('cashew', 'Cashew');  -- admin may add crops

reset role;
-- Sita's report survived Ravi's delete attempt
do $$ begin
  assert exists (select 1 from public.diagnosis_reports where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
         'Sita report intact';
  -- Chemical treatment without a safety note is rejected by constraint
  insert into public.diseases (id, crop_id, slug, name_en)
  select 'dddddddd-0000-0000-0000-000000000001', id, 'test-blight', 'Test blight'
  from public.crops where slug = 'tomato';
  begin
    insert into public.treatment_guides (disease_id, category, title, guidance, source_title)
    values ('dddddddd-0000-0000-0000-000000000001', 'chemical', 't', 'g', 's');
    raise exception 'FAIL: chemical guide without safety note accepted';
  exception when check_violation then null; end;
end $$;

\echo 'ALL RLS TESTS PASSED'
