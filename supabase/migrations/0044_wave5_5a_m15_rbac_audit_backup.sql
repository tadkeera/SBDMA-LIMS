-- Wave 5 · Station 5A · migration 0044 (M15 admin, RBAC, audit, locked settings, backup, monitoring, sessions)
-- Approved by owner under DEC-94 (Directive 28). Additive only: migrations 0001-0043 are not edited.
-- Rules applied: DEC-67 (no direct grants on new tables; access only through wf_* SECURITY DEFINER functions),
-- DEC-09 (no physical delete on new tables), DEC-14 (audit), DEC-35 as amended by DEC-94 (AUDITOR and QA_OFFICER read
-- through wf_* only), DEC-58 (no approve_sign for the five derived roles), DEC-61/DEC-19 (free-plan backup is PROVISIONAL).
-- Dedupe (DEC-94 §2.5): feature flags reuse system_settings (category FEATURE_FLAG); no feature_flags table is created.

-- 0. Shared helpers ----------------------------------------------------------
create or replace function public.forbid_physical_delete() returns trigger language plpgsql as $$
begin
  raise exception 'DEC-09: physical delete is forbidden (table=%)', tg_table_name using errcode = 'check_violation';
end $$;

create or replace function public.w5_require_reason(p_reason text) returns void language plpgsql as $$
begin
  if nullif(btrim(coalesce(p_reason, '')), '') is null or length(btrim(p_reason)) < 5 then
    raise exception 'REASON_REQUIRED: a reason of at least 5 characters is required' using errcode = '22023';
  end if;
end $$;

-- 1. Audit coverage for admin writes (G-5A-02, DEC-14) ------------------------
do $$ declare t text; begin
  foreach t in array array['users','roles','permissions','user_roles','role_permissions','documents','departments','sites','locations'] loop
    execute format('drop trigger if exists trg_w5_audit on public.%I', t);
    execute format('create trigger trg_w5_audit after insert or update or delete on public.%I for each row execute function public.audit_row_change()', t);
  end loop;
end $$;

-- 2. Locked baseline settings (G-5A-05). Refused in the database. The name sorts first so it runs before
--    the DEC-09 delete guard of 0014 and the refusal carries the LOCKED_SETTING code.
create or replace function public.w5_guard_locked_setting() returns trigger language plpgsql as $$
begin
  if old.is_locked_baseline then
    raise exception 'LOCKED_SETTING: % refused (setting_key=%)', tg_op, old.setting_key using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists aa_trg_w5_locked_setting on public.system_settings;
create trigger aa_trg_w5_locked_setting before update or delete on public.system_settings
  for each row execute function public.w5_guard_locked_setting();

-- 3. DEC-58: a derived role can never hold approve_sign (enforced on the mapping table itself)
create or replace function public.w5_guard_derived_approve_sign() returns trigger language plpgsql as $$
declare v_role text; v_perm text;
begin
  select r.code into v_role from public.roles r where r.id = new.role_id;
  select p.code into v_perm from public.permissions p where p.id = new.permission_id;
  if v_perm = 'approve_sign' and v_role in ('AUDITOR','INSTRUMENT_OFFICER','INVENTORY_OFFICER','TRAINING_COORDINATOR','AI_SERVICE') then
    raise exception 'DERIVED_ROLE_NO_APPROVE_SIGN: role % cannot hold approve_sign (DEC-58)', v_role using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists trg_w5_derived_approve_sign on public.role_permissions;
create trigger trg_w5_derived_approve_sign before insert or update on public.role_permissions
  for each row execute function public.w5_guard_derived_approve_sign();

-- 4. Secure helper for new tables: RLS on, zero grants, row meta, no physical delete, audit (DEC-67, DEC-09, DEC-14)
create or replace function public.w5_secure_new_table(p_table text) returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', p_table);
  execute format('revoke all on table public.%I from public, anon, authenticated', p_table);
  execute format('drop trigger if exists trg_row_meta on public.%I', p_table);
  execute format('create trigger trg_row_meta before update on public.%I for each row execute function public.set_row_meta()', p_table);
  execute format('drop trigger if exists trg_no_physical_delete on public.%I', p_table);
  execute format('create trigger trg_no_physical_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', p_table);
  execute format('drop trigger if exists trg_w5_audit on public.%I', p_table);
  execute format('create trigger trg_w5_audit after insert or update on public.%I for each row execute function public.audit_row_change()', p_table);
end $$;

-- 5. New tables (M15) --------------------------------------------------------
create table if not exists public.backup_runs (
  id uuid primary key default gen_random_uuid(),
  run_kind text not null check (run_kind in ('LOGICAL_SNAPSHOT')),
  data_class text not null default 'SIMULATED' check (data_class = 'SIMULATED'),
  scope_label text not null check (scope_label like 'PROVISIONAL%FREE-PLAN DEMO%'),
  status text not null check (status in ('COMPLETED','FAILED')),
  row_count integer not null check (row_count >= 0),
  size_bytes bigint not null check (size_bytes >= 0),
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
  payload jsonb not null,
  reason text not null check (length(btrim(reason)) >= 5),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

create table if not exists public.backup_restore_tests (
  id uuid primary key default gen_random_uuid(),
  backup_run_id uuid not null references public.backup_runs(id),
  check_kind text not null check (check_kind in ('NON_DESTRUCTIVE_REHEARSAL')),
  result text not null check (result in ('PASS','FAIL')),
  recomputed_sha256 text,
  rehearsed_rows integer not null default 0 check (rehearsed_rows >= 0),
  live_tables_touched boolean not null default false check (live_tables_touched = false),
  detail text,
  tested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id),
  username text not null,
  outcome text not null check (outcome in ('SUCCESS','FAILURE')),
  client_label text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id),
  status text not null check (status in ('ACTIVE','ENDED')),
  client_label text,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

create table if not exists public.monitoring_snapshots (
  id uuid primary key default gen_random_uuid(),
  captured_at timestamptz not null default now(),
  metrics jsonb not null,
  captured_by uuid default public.current_app_user_id(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

select public.w5_secure_new_table('backup_runs');
select public.w5_secure_new_table('backup_restore_tests');
select public.w5_secure_new_table('login_history');
select public.w5_secure_new_table('user_sessions');
select public.w5_secure_new_table('monitoring_snapshots');

-- Evidence tables are append-only (DEC-14 pattern, existing forbid_mutation): no UPDATE, no DELETE
do $$ declare t text; begin
  foreach t in array array['backup_runs','backup_restore_tests','login_history','monitoring_snapshots'] loop
    execute format('drop trigger if exists trg_append_only on public.%I', t);
    execute format('create trigger trg_append_only before update or delete on public.%I for each row execute function public.forbid_mutation()', t);
  end loop;
end $$;

-- 6. M15 functions -----------------------------------------------------------
-- 6.1 PG-RPT-AUDIT, PG-ADM-AUDIT (AUDITOR and SUPER_ADMIN, read only)
create or replace function public.wf_list_audit_events(p_limit integer default 200, p_entity text default null)
returns setof public.audit_events language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR']);
  return query
    select e.* from public.audit_events e
     where p_entity is null or e.entity like p_entity || '%'
     order by e.occurred_at desc nulls last
     limit greatest(least(coalesce(p_limit, 200), 1000), 1);
end $$;

-- 6.2 PG-ADM-USERS (SUPER_ADMIN only; DEC-35)
create or replace function public.wf_list_users()
returns table (username text, display_name text, status text, roles text, version integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  return query
    select u.username, u.display_name, u.status,
           coalesce((select string_agg(r.code, ', ' order by r.code)
                       from public.user_roles ur join public.roles r on r.id = ur.role_id
                      where ur.user_id = u.id), '') as roles,
           u.version
      from public.users u
     order by u.username;
end $$;

-- 6.3 PG-ADM-ROLES (SUPER_ADMIN, AUDITOR)
create or replace function public.wf_list_roles()
returns table (code text, name text, description text, permission_codes text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR']);
  return query
    select r.code, r.name, r.description,
           coalesce((select string_agg(p.code, ', ' order by p.code)
                       from public.role_permissions rp join public.permissions p on p.id = rp.permission_id
                      where rp.role_id = r.id), '') as permission_codes
      from public.roles r
     order by r.code;
end $$;

-- 6.4 PG-ADM-PERM, PG-ADM-ROLEMATRIX read (SUPER_ADMIN, AUDITOR, QA_OFFICER; DEC-94 §2.1)
create or replace function public.wf_list_role_matrix()
returns table (role_code text, permission_code text, scope_note text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR','QA_OFFICER']);
  return query
    select r.code, p.code, rp.scope_note
      from public.role_permissions rp
      join public.roles r on r.id = rp.role_id
      join public.permissions p on p.id = rp.permission_id
     order by r.code, p.code;
end $$;

-- 6.5 PG-ADM-ROLEMATRIX write (SUPER_ADMIN only). A derived role cannot be granted approve_sign (trigger, DEC-58).
create or replace function public.wf_set_role_permission(p_role_code text, p_permission_code text, p_grant boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_role uuid; v_perm uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  select id into v_role from public.roles where code = p_role_code;
  if v_role is null then raise exception 'ROLE_NOT_FOUND' using errcode = 'P0002'; end if;
  select id into v_perm from public.permissions where code = p_permission_code;
  if v_perm is null then raise exception 'PERMISSION_NOT_FOUND' using errcode = 'P0002'; end if;
  if p_grant then
    insert into public.role_permissions (role_id, permission_id, scope_note)
    select v_role, v_perm, left(btrim(p_reason), 200)
     where not exists (select 1 from public.role_permissions where role_id = v_role and permission_id = v_perm);
  else
    delete from public.role_permissions where role_id = v_role and permission_id = v_perm;
  end if;
end $$;

-- 6.6 PG-ADM-LOGINS (AUDITOR and SUPER_ADMIN read) and the login write path (own session only)
create or replace function public.wf_list_login_history(p_limit integer default 200)
returns setof public.login_history language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR']);
  return query select h.* from public.login_history h
    order by h.occurred_at desc limit greatest(least(coalesce(p_limit, 200), 1000), 1);
end $$;

create or replace function public.wf_list_user_sessions()
returns setof public.user_sessions language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR']);
  return query select s.* from public.user_sessions s order by s.started_at desc;
end $$;

-- Called by the signed-in user after a successful sign-in. Failed attempts need a server-side path (gap noted in 5A report).
create or replace function public.wf_record_login_event(p_client_label text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public.current_app_user_id(); v_id uuid; v_name text;
begin
  if v_uid is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  select u.username into v_name from public.users u where u.id = v_uid;
  insert into public.login_history (user_id, username, outcome, client_label)
  values (v_uid, v_name, 'SUCCESS', left(p_client_label, 120)) returning id into v_id;
  insert into public.user_sessions (user_id, status, client_label)
  values (v_uid, 'ACTIVE', left(p_client_label, 120));
  return v_id;
end $$;

-- 6.7 PG-ADM-SETTINGS and PG-SEC-SETTINGS (read: SUPER_ADMIN, AUDITOR)
create or replace function public.wf_list_system_settings()
returns table (setting_key text, category text, value_jsonb jsonb, is_locked_baseline boolean, version integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','AUDITOR']);
  return query select s.setting_key, s.category, s.value_jsonb, s.is_locked_baseline, s.version
                 from public.system_settings s order by s.category, s.setting_key;
end $$;

-- Write (SUPER_ADMIN). Locked baseline keys return LOCKED_SETTING before any change (trigger repeats the rule).
create or replace function public.wf_set_system_setting(p_setting_key text, p_value jsonb, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_locked boolean;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  select s.is_locked_baseline into v_locked from public.system_settings s where s.setting_key = p_setting_key;
  if not found then raise exception 'SETTING_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_locked then raise exception 'LOCKED_SETTING: % requires change control', p_setting_key using errcode = 'check_violation'; end if;
  update public.system_settings set value_jsonb = p_value, description = left(btrim(p_reason), 300)
   where setting_key = p_setting_key;
end $$;

-- Feature flags (DEC-94 §2.5): stored in system_settings, category FEATURE_FLAG, key prefix flag.
create or replace function public.wf_list_feature_flags()
returns table (flag_key text, enabled boolean, reason text, updated_at timestamptz, version integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  return query select substr(s.setting_key, 6), coalesce((s.value_jsonb ->> 'enabled')::boolean, false),
                      s.description, s.updated_at, s.version
                 from public.system_settings s where s.category = 'FEATURE_FLAG' order by s.setting_key;
end $$;

create or replace function public.wf_set_feature_flag(p_flag_key text, p_enabled boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  if p_flag_key is null or p_flag_key !~ '^[a-z0-9_]{3,60}$' then
    raise exception 'FLAG_KEY_INVALID' using errcode = '22023';
  end if;
  insert into public.system_settings (setting_key, category, value_jsonb, description, gmp_impact, is_locked_baseline)
  values ('flag.' || p_flag_key, 'FEATURE_FLAG', jsonb_build_object('enabled', coalesce(p_enabled, false)),
          left(btrim(p_reason), 300), false, false)
  on conflict (setting_key) do update
     set value_jsonb = excluded.value_jsonb, description = excluded.description;
end $$;

-- 6.8 PG-ADM-BACKUP: free-plan PROVISIONAL logical snapshot with a non-destructive rehearsal (DEC-19, DEC-23, DEC-61)
create or replace function public.wf_run_logical_snapshot(p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_payload jsonb; v_rows integer; v_hash text; v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  v_payload := jsonb_build_object(
    'departments',      coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.departments d), '[]'::jsonb),
    'sites',            coalesce((select jsonb_agg(to_jsonb(s) order by s.id) from public.sites s), '[]'::jsonb),
    'locations',        coalesce((select jsonb_agg(to_jsonb(l) order by l.id) from public.locations l), '[]'::jsonb),
    'roles',            coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from public.roles r), '[]'::jsonb),
    'permissions',      coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from public.permissions p), '[]'::jsonb),
    'role_permissions', coalesce((select jsonb_agg(to_jsonb(rp) order by rp.id) from public.role_permissions rp), '[]'::jsonb),
    'system_settings',  coalesce((select jsonb_agg(to_jsonb(ss) order by ss.id) from public.system_settings ss), '[]'::jsonb));
  v_rows := (select count(*) from public.departments) + (select count(*) from public.sites)
          + (select count(*) from public.locations) + (select count(*) from public.roles)
          + (select count(*) from public.permissions) + (select count(*) from public.role_permissions)
          + (select count(*) from public.system_settings);
  v_hash := encode(sha256(convert_to(v_payload::text, 'UTF8')), 'hex');
  insert into public.backup_runs (run_kind, scope_label, status, row_count, size_bytes, sha256_hex, payload, reason)
  values ('LOGICAL_SNAPSHOT',
          'PROVISIONAL / FREE-PLAN DEMO: SIMULATED logical snapshot of configuration and reference tables. Not a production backup (DEC-61, DEC-19).',
          'COMPLETED', v_rows, octet_length(v_payload::text), v_hash, v_payload, left(btrim(p_reason), 300))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_verify_logical_snapshot(p_backup_run_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_payload jsonb; v_stored text; v_hash text; v_ok boolean; v_detail text := ''; v_n bigint; v_total bigint := 0; t text;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  select b.payload, b.sha256_hex into v_payload, v_stored from public.backup_runs b where b.id = p_backup_run_id;
  if not found then raise exception 'BACKUP_RUN_NOT_FOUND' using errcode = 'P0002'; end if;
  v_hash := encode(sha256(convert_to(v_payload::text, 'UTF8')), 'hex');
  v_ok := v_hash = v_stored;
  if not v_ok then v_detail := 'sha256 mismatch; '; end if;
  -- Rehearsal: every stored row must parse back into its table type. Nothing is written to any table.
  foreach t in array array['departments','sites','locations','roles','permissions','role_permissions','system_settings'] loop
    execute format('select count(*) from jsonb_populate_recordset(null::public.%I, $1)', t) into v_n using v_payload -> t;
    if v_n is distinct from jsonb_array_length(v_payload -> t) then
      v_ok := false; v_detail := v_detail || t || ' row count mismatch; ';
    end if;
    v_total := v_total + coalesce(v_n, 0);
  end loop;
  insert into public.backup_restore_tests (backup_run_id, check_kind, result, recomputed_sha256, rehearsed_rows, detail)
  values (p_backup_run_id, 'NON_DESTRUCTIVE_REHEARSAL', case when v_ok then 'PASS' else 'FAIL' end, v_hash, v_total,
          coalesce(nullif(v_detail, ''), 'sha256 and row counts match; rows parse into table types; no live table written'));
  return case when v_ok then 'PASS' else 'FAIL' end;
end $$;

create or replace function public.wf_list_backup_runs()
returns table (id uuid, run_kind text, scope_label text, status text, row_count integer, size_bytes bigint,
               sha256_hex text, reason text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  return query select b.id, b.run_kind, b.scope_label, b.status, b.row_count, b.size_bytes, b.sha256_hex, b.reason, b.created_at
                 from public.backup_runs b order by b.created_at desc;
end $$;

create or replace function public.wf_list_backup_restore_tests()
returns setof public.backup_restore_tests language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  return query select t.* from public.backup_restore_tests t order by t.tested_at desc;
end $$;

-- 6.9 PG-ADM-MONITOR: metrics are computed here, never taken from the caller
create or replace function public.wf_capture_monitoring_snapshot()
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  insert into public.monitoring_snapshots (metrics)
  values (jsonb_build_object(
    'users_active',        (select count(*) from public.users where status = 'Active'),
    'user_sessions_active',(select count(*) from public.user_sessions where status = 'ACTIVE'),
    'audit_events_24h',    (select count(*) from public.audit_events where occurred_at > now() - interval '24 hours'),
    'locked_settings',     (select count(*) from public.system_settings where is_locked_baseline),
    'public_tables',       (select count(*) from pg_tables where schemaname = 'public'),
    'public_tables_rls_off',(select count(*) from pg_tables where schemaname = 'public' and rowsecurity = false),
    'backup_runs',         (select count(*) from public.backup_runs)))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_monitoring_snapshots(p_limit integer default 50)
returns setof public.monitoring_snapshots language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  return query select m.* from public.monitoring_snapshots m
    order by m.captured_at desc limit greatest(least(coalesce(p_limit, 50), 500), 1);
end $$;

-- 7. Grants for the M15 functions: execute only for authenticated (DEC-67)
do $$ declare f text; begin
  foreach f in array array[
    'wf_list_audit_events(integer,text)', 'wf_list_users()', 'wf_list_roles()', 'wf_list_role_matrix()',
    'wf_set_role_permission(text,text,boolean,text)', 'wf_list_login_history(integer)', 'wf_list_user_sessions()',
    'wf_record_login_event(text)', 'wf_list_system_settings()', 'wf_set_system_setting(text,jsonb,text)',
    'wf_list_feature_flags()', 'wf_set_feature_flag(text,boolean,text)', 'wf_run_logical_snapshot(text)',
    'wf_verify_logical_snapshot(uuid)', 'wf_list_backup_runs()', 'wf_list_backup_restore_tests()',
    'wf_capture_monitoring_snapshot()', 'wf_list_monitoring_snapshots(integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Helper no longer needed after the tables are secured.
drop function if exists public.w5_secure_new_table(text);
