-- Migration 0058 (Wave 6, Station 6B, DEC-105). Cumulative. 0001-0057 are not modified.
-- Why: AUDITOR is read-only in Wave 6. The 0053 write functions list AUDITOR (register device, enqueue), so an
-- AUDITOR-only user could write M20 rows. Found by http_6b.mjs (6B-B6). Owner rule: AUDITOR writes return 403.
-- Fix: a before-write guard on the four M20 tables that 0053 writes. It refuses a user whose only write-capable
-- role is AUDITOR (42501 FORBIDDEN_ROLE, mapped to 403). Users with another role are unchanged.
-- Zero new tables. Zero direct table grants (DEC-67). The guard function is EXECUTE authenticated only.

create or replace function public.w6_forbid_auditor_only_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public.current_app_user_id(); v_aud boolean; v_other boolean;
begin
  if v_uid is null then return new; end if;
  select exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                  where ur.user_id = v_uid and r.code = 'AUDITOR'),
         exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                  where ur.user_id = v_uid and r.code <> 'AUDITOR')
    into v_aud, v_other;
  if v_aud and not v_other then
    raise exception 'FORBIDDEN_ROLE: AUDITOR is read-only' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger trg_w6_auditor_readonly before insert or update on public.sync_devices
  for each row execute function public.w6_forbid_auditor_only_write();
create trigger trg_w6_auditor_readonly before insert or update on public.sync_queue_items
  for each row execute function public.w6_forbid_auditor_only_write();
create trigger trg_w6_auditor_readonly before insert or update on public.sync_conflicts
  for each row execute function public.w6_forbid_auditor_only_write();
create trigger trg_w6_auditor_readonly before insert or update on public.offline_policy_rules
  for each row execute function public.w6_forbid_auditor_only_write();

revoke all on function public.w6_forbid_auditor_only_write() from public, anon;
grant execute on function public.w6_forbid_auditor_only_write() to authenticated;

-- Self-check: 4 guard triggers, the function is not executable by anon or PUBLIC, and no table grant was added.
do $$
declare v_trg integer; v_anon integer; v_direct integer;
begin
  select count(*) into v_trg from pg_trigger t join pg_class c on c.oid = t.tgrelid
   where not t.tgisinternal and t.tgname = 'trg_w6_auditor_readonly'
     and c.relname in ('sync_devices', 'sync_queue_items', 'sync_conflicts', 'offline_policy_rules');
  if v_trg <> 4 then raise exception 'AUDITOR_GUARD_TRIGGERS %', v_trg using errcode = 'P0001'; end if;
  select count(*) into v_anon from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'w6_forbid_auditor_only_write'
     and has_function_privilege('anon', p.oid, 'execute');
  if v_anon <> 0 then raise exception 'ANON_EXEC_REMAINS %', v_anon using errcode = 'P0001'; end if;
  select count(*) into v_direct from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.grantee in ('PUBLIC', 'anon', 'authenticated')
     and g.table_name in ('sync_devices', 'sync_queue_items', 'sync_conflicts', 'offline_policy_rules')
     and g.privilege_type in ('INSERT', 'UPDATE', 'DELETE');
  if v_direct <> 0 then raise exception 'DIRECT_WRITE_GRANTS %', v_direct using errcode = 'P0001'; end if;
end $$;
