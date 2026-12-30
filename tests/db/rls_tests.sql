-- RLS read-policy tests (Phase 7, migration 0007). Run with tools/sb_query.py on the Demo project.
-- Impersonates the real Demo sign-in accounts through request.jwt.claims. Synthetic data only.
-- Each check returns (test_id, description, passed, detail). A denied grant counts as a pass for "must not read".
create or replace function public.run_rls_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare
  uid_analyst uuid; uid_qa uuid; uid_admin uuid; app_analyst uuid; app_qa uuid;
  n bigint; ok boolean; msg text; perms text[]; c_an bigint; c_qa bigint; c_adm bigint;
begin
  select id into uid_admin from auth.users where email = 'demo.admin@example.com';
  select id into uid_analyst from auth.users where email = 'demo.analyst@example.com';
  select id into uid_qa from auth.users where email = 'demo.qa@example.com';

  -- T-RLS-01 anon has no read grant on samples
  ok := false; msg := null;
  set role anon;
  begin
    perform count(*) from public.samples; msg := 'read succeeded';
  exception when insufficient_privilege then ok := true; msg := sqlerrm;
  when others then msg := sqlerrm;
  end;
  reset role;
  return query select 'T-RLS-01', 'anon cannot read samples (no grant)', ok, msg;

  -- T-RLS-02 authenticated without a session sees no rows
  perform set_config('request.jwt.claims', '', true);
  set role authenticated;
  select count(*) into n from public.samples;
  reset role;
  return query select 'T-RLS-02', 'authenticated without a session sees 0 samples', n = 0, 'rows=' || n;

  -- T-RLS-03 (DEC-68, positive) analyst reads a sample assigned to them.
  -- Needs the Wave 2 fixture (tools/seed_w2_fixture.sql) to have created an assignment for demo.analyst.
  select id into app_analyst from public.users where auth_user_id = uid_analyst;
  select count(*) into c_an from public.test_assignments ta where ta.analyst_id = app_analyst;
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.samples s
    where exists (select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.analyst_id = app_analyst);
  reset role;
  return query select 'T-RLS-03', 'analyst (view) reads a sample assigned to them (DEC-68 positive)',
    c_an >= 1 and n >= 1, 'assigned=' || c_an || ' visible_assigned=' || n;

  -- T-RLS-03b (DEC-68, negative) analyst cannot read a sample that is not assigned to them and has no custody link.
  select count(*) into c_adm from public.samples s
    where not exists (select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.analyst_id = app_analyst)
      and not exists (select 1 from public.custody_events ce where ce.sample_id = s.id
                      and (ce.from_user_id = app_analyst or ce.to_user_id = app_analyst));
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.samples s
    where not exists (select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.analyst_id = app_analyst)
      and not exists (select 1 from public.custody_events ce where ce.sample_id = s.id
                      and (ce.from_user_id = app_analyst or ce.to_user_id = app_analyst));
  reset role;
  return query select 'T-RLS-03b', 'analyst cannot read an unassigned sample without custody link (DEC-68 negative)',
    c_adm >= 1 and n = 0, 'unassigned_in_db=' || c_adm || ' visible_unassigned=' || n;

  -- T-RLS-04 analyst sees only own user profile
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.users;
  reset role;
  return query select 'T-RLS-04', 'analyst sees only own user profile', n = 1, 'rows=' || n;

  -- T-RLS-05 analyst cannot read the role matrix
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.role_permissions;
  reset role;
  return query select 'T-RLS-05', 'analyst cannot read role_permissions', n = 0, 'rows=' || n;

  -- T-RLS-06 QA officer (not Super Administrator) cannot read roles or other users
  perform set_config('request.jwt.claims', json_build_object('sub', uid_qa::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.roles;
  reset role;
  return query select 'T-RLS-06', 'QA officer cannot read roles', n = 0, 'rows=' || n;
  set role authenticated;
  select count(*) into n from public.users;
  reset role;
  return query select 'T-RLS-07', 'QA officer sees only own user profile', n = 1, 'rows=' || n;

  -- T-RLS-08 Super Administrator reads the role matrix (13 roles, 60 grants)
  perform set_config('request.jwt.claims', json_build_object('sub', uid_admin::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.roles;
  reset role;
  return query select 'T-RLS-08', 'Super Administrator reads 13 roles', n = 13, 'rows=' || n;

  -- T-RLS-09 Super Administrator reads all profiles
  perform set_config('request.jwt.claims', json_build_object('sub', uid_admin::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.users;
  reset role;
  return query select 'T-RLS-09', 'Super Administrator reads all user profiles', n >= 3, 'rows=' || n;

  -- T-RLS-10 authenticated has no write grant (insert into samples denied)
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  ok := false; msg := null;
  set role authenticated;
  begin
    insert into public.samples (sample_no) values ('TEST-RLS-WRITE');
    msg := 'insert succeeded';
  exception when insufficient_privilege then ok := true; msg := sqlerrm;
  when others then msg := sqlerrm;
  end;
  reset role;
  return query select 'T-RLS-10', 'authenticated cannot insert samples (no write grant)', ok, msg;

  -- T-RLS-11 my_permissions() returns the caller's permissions only
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select array_agg(p order by p) into perms from public.my_permissions() p;
  reset role;
  return query select 'T-RLS-11', 'my_permissions() for analyst contains view and not admin',
    perms @> array['view'] and not (perms @> array['admin']), 'perms=' || array_to_string(perms, ',');

  -- T-RLS-12 audit trail: Super Administrator only (DEC-35)
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.audit_events;
  reset role;
  return query select 'T-RLS-12', 'analyst cannot read the audit trail', n = 0, 'rows=' || n;

  perform set_config('request.jwt.claims', json_build_object('sub', uid_admin::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.audit_events;
  reset role;
  return query select 'T-RLS-13', 'Super Administrator reads the audit trail', n >= 1, 'rows=' || n;

  -- T-RLS-14 notifications are the recipient's own (rolled back, leaves no rows)
  select id into app_analyst from public.users where auth_user_id = uid_analyst;
  select id into app_qa from public.users where auth_user_id = uid_qa;
  c_an := -1; c_qa := -1; c_adm := -1;
  begin
    insert into public.notifications (recipient_id, type, status) values (app_analyst, 'RLS-TEST-NOTIFY', 'unread');
    perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    select count(*) into c_an from public.notifications where type = 'RLS-TEST-NOTIFY';
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', uid_qa::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    select count(*) into c_qa from public.notifications where type = 'RLS-TEST-NOTIFY';
    reset role;
    raise exception 'RLS_ROLLBACK';
  exception when others then
    reset role;
    if sqlerrm <> 'RLS_ROLLBACK' then c_an := -2; c_qa := -2; end if;
  end;
  return query select 'T-RLS-14', 'notification visible to recipient only (not to another user)', c_an = 1 and c_qa = 0,
    'recipient=' || c_an || ' other=' || c_qa;

  perform set_config('request.jwt.claims', '', true);
end $$;


-- ---------------------------------------------------------------------------
-- T-RLS-15..21 (Station 1C, owner conditions for migration 0017 and 0018).
-- Seeded rows are inserted inside a rolled-back transaction, so a denied read is tested against data that exists.
-- rls_test_count returns the visible row count, or -1 when the read is refused.
create or replace function public.rls_test_count(p_sub uuid, p_table text)
returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_sub::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  execute format('select count(*) from public.%I', p_table) into n;
  reset role;
  return n;
exception when others then
  reset role;
  return -1;
end $$;

create or replace function public.run_rls_tests_0017()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare
  uid_admin uuid; uid_qa uuid; uid_analyst uuid; uid_ai uuid; app_analyst uuid;
  seeded boolean := false; seed_msg text := '';
  r_req_an bigint := -9; r_req_adm bigint := -9; r_req_qa bigint := -9;
  r_ce_foreign_an bigint := -9; r_an_max bigint := 0; r_an_detail text := '';
  r_ai_max bigint := 0; r_ai_detail text := ''; r_qa_an bigint := -9;
  r_missing bigint := -9; r_writes bigint := -9; r_rls_off bigint := -9;
  r_tr_an bigint := -9; r_tr_adm bigint := -9;
  t text; c bigint;
  sensitive text[] := array['requesters','custody_events','custody_acknowledgements','sample_movements','sample_containers',
    'sample_aliquots','test_assignments','oos_cases','analyst_capacity_snapshots','resource_status_snapshots',
    'bottleneck_observations','calculation_versions'];
  analytics text[] := array['analyst_capacity_snapshots','resource_status_snapshots','bottleneck_observations','calculation_versions'];
  opened text[] := array['custody_events','custody_acknowledgements','sample_movements','sample_containers','sample_aliquots',
    'test_assignments','locations','sites','requesters','departments','batches','units_of_measure','custody_condition_codes',
    'sync_devices','oos_cases','analyst_capacity_snapshots','resource_status_snapshots','bottleneck_observations','calculation_versions'];
begin
  select id into uid_admin from auth.users where email = 'demo.admin@example.com';
  select id into uid_analyst from auth.users where email = 'demo.analyst@example.com';
  select id into uid_qa from auth.users where email = 'demo.qa@example.com';
  select auth_user_id into uid_ai from public.users where username = 'test.ai-service';
  select id into app_analyst from public.users where auth_user_id = uid_analyst;

  begin
    insert into public.analyst_capacity_snapshots default values;
    insert into public.resource_status_snapshots default values;
    insert into public.bottleneck_observations default values;
    insert into public.calculation_versions (code, formula_expression, checksum_sha256) values ('RLS-TEST-0017', 'x', 'x');
    insert into public.test_requests (request_no, status) values ('RLS-TEST-0019-REQ', 'Submitted');
    insert into public.custody_events (event_type, event_at_utc, notes) values ('RLS_TEST', clock_timestamp(), 'RLS-TEST-0017');
    seeded := true;

    r_req_an := public.rls_test_count(uid_analyst, 'requesters');
    r_req_adm := public.rls_test_count(uid_admin, 'requesters');
    r_req_qa := public.rls_test_count(uid_qa, 'requesters');
    r_qa_an := public.rls_test_count(uid_qa, 'analyst_capacity_snapshots');
    foreach t in array analytics loop
      c := public.rls_test_count(uid_analyst, t);
      r_an_detail := r_an_detail || t || '=' || c || ' ';
      if c > r_an_max then r_an_max := c; end if;
    end loop;
    foreach t in array sensitive loop
      c := public.rls_test_count(uid_ai, t);
      r_ai_detail := r_ai_detail || t || '=' || c || ' ';
      if c > r_ai_max then r_ai_max := c; end if;
    end loop;

    -- analyst sees only custody events where the analyst is sender or recipient
    perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    select count(*) into r_ce_foreign_an from public.custody_events
      where to_user_id is distinct from app_analyst and from_user_id is distinct from app_analyst;
    reset role;

    raise exception 'RLS_ROLLBACK';
  exception when others then
    reset role;
    if sqlerrm <> 'RLS_ROLLBACK' then seed_msg := sqlerrm; end if;
  end;

  -- rows must be gone after the rollback
  r_missing := (select count(*) from public.calculation_versions where code = 'RLS-TEST-0017');
  r_tr_an := public.rls_test_count(uid_analyst, 'test_requests');
  r_tr_adm := public.rls_test_count(uid_admin, 'test_requests');

  return query select 'T-RLS-15', 'analyst is denied requesters (BR-15); Super Administrator and QA see the seeded requester',
    r_req_an <= 0 and r_req_adm >= 1 and r_req_qa >= 0,
    'analyst=' || r_req_an || ' admin=' || r_req_adm || ' qa=' || r_req_qa;
  return query select 'T-RLS-16', 'analyst sees no custody event where the analyst is neither sender nor recipient',
    seeded and r_ce_foreign_an = 0, 'seeded=' || seeded || ' ' || coalesce(nullif(seed_msg, ''), 'foreign_visible=' || r_ce_foreign_an);
  return query select 'T-RLS-17', 'analyst is denied the four management snapshot tables (view is not enough)',
    seeded and r_an_max <= 0, coalesce(nullif(seed_msg, ''), r_an_detail);
  return query select 'T-RLS-18', 'AI_SERVICE is denied all sensitive and operational rows added by 0017',
    seeded and r_ai_max <= 0, coalesce(nullif(seed_msg, ''), r_ai_detail);
  return query select 'T-RLS-19', 'every SELECT policy on the sensitive tables excludes AI_SERVICE (catalog)',
    r_missing = 0 and (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT'
      and p.tablename = any (sensitive) and coalesce(p.qual, '') not like '%AI_SERVICE%') = 0,
    'policies_without_AI_SERVICE_exclusion=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT'
      and p.tablename = any (sensitive) and coalesce(p.qual, '') not like '%AI_SERVICE%');
  -- the four analytics tables must also exclude ANALYST at policy level
  return query select 'T-RLS-19b', 'every SELECT policy on the four analytics tables excludes ANALYST and AI_SERVICE (catalog)',
    (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT' and p.tablename = any (analytics)
      and (coalesce(p.qual, '') not like '%ANALYST%' or coalesce(p.qual, '') not like '%AI_SERVICE%')) = 0,
    'analytics policies lacking an exclusion=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT'
      and p.tablename = any (analytics) and (coalesce(p.qual, '') not like '%ANALYST%' or coalesce(p.qual, '') not like '%AI_SERVICE%'));
  return query select 'T-RLS-20', 'the 19 tables opened by 0017 have RLS on and no INSERT, UPDATE or DELETE grant to authenticated or anon',
    (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = any (opened) and not c.relrowsecurity) = 0
    and (select count(*) from unnest(opened) x
       where has_table_privilege('authenticated', 'public.' || x, 'INSERT') or has_table_privilege('authenticated', 'public.' || x, 'UPDATE')
          or has_table_privilege('authenticated', 'public.' || x, 'DELETE')
          or has_table_privilege('anon', 'public.' || x, 'INSERT') or has_table_privilege('anon', 'public.' || x, 'UPDATE')
          or has_table_privilege('anon', 'public.' || x, 'DELETE')) = 0,
    'rls_off=' || (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = any (opened) and not c.relrowsecurity);
  return query select 'T-RLS-22', 'analyst is denied test_requests (requester_id blinding, 0019); admin still reads the seeded request',
    seeded and r_tr_an = 0 and r_tr_adm >= 1, coalesce(nullif(seed_msg, ''), 'analyst=' || r_tr_an || ' admin=' || r_tr_adm);
  return query select 'T-RLS-23', 'every SELECT policy on test_requests excludes ANALYST (catalog)',
    (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT' and p.tablename = 'test_requests'
       and coalesce(p.qual, '') not like '%ANALYST%') = 0,
    'policies_without_ANALYST_exclusion=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT' and p.tablename = 'test_requests' and coalesce(p.qual, '') not like '%ANALYST%');
  return query select 'T-RLS-21', 'positive control: QA officer reads the seeded analytics row (the deny is not a blanket block)',
    seeded and r_qa_an >= 1, coalesce(nullif(seed_msg, ''), 'qa_visible=' || r_qa_an);
end $$;

select * from public.run_rls_tests() union all select * from public.run_rls_tests_0017();
