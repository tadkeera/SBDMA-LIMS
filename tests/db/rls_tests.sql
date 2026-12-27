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

  -- T-RLS-03 analyst (view permission) can read samples
  perform set_config('request.jwt.claims', json_build_object('sub', uid_analyst::text, 'role', 'authenticated')::text, true);
  set role authenticated;
  select count(*) into n from public.samples;
  reset role;
  return query select 'T-RLS-03', 'analyst (view) reads samples', n >= 1, 'rows=' || n;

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

select * from public.run_rls_tests();
