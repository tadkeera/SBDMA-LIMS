BEGIN;
-- Migration 0048 (Wave 6, Station 6A, DEC-101).
-- 1) GAP-5C3-IMPORT-SAMPLES-DB: add 'samples' to ck_import_blocks_regulated_records.
-- 2) DEC-67: revoke direct SELECT on resource_status_snapshots and sync_devices from
--    PUBLIC, anon and authenticated. Screens read through EXECUTE-only SECURITY DEFINER
--    functions that apply the same predicates as the former RLS read policies.
-- Migrations 0001-0047 are not modified.

alter table public.import_batches drop constraint ck_import_blocks_regulated_records;
alter table public.import_batches add constraint ck_import_blocks_regulated_records check (
  operation_mode = 'PORTABILITY_EXPORT'
  or lower(target_entity) <> all (array['test_results','certificates','electronic_signatures','audit_events','custody_events','ai_policy_events','samples']));

-- Same predicate as policy resource_status_snapshots_read_view.
create or replace function public.wf_list_resource_status_snapshots(p_limit integer default 200)
returns table (id uuid, resource_type text, resource_id text, status text, utilization_pct numeric, captured_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not (public.has_perm('view') and not public.has_role('ANALYST') and not public.has_role('AI_SERVICE')) then
    raise exception 'FORBIDDEN_RESOURCE_READ' using errcode = '42501';
  end if;
  return query
    select r.id, r.resource_type, r.resource_id, r.status, r.utilization_pct, r.captured_at
    from public.resource_status_snapshots r
    order by r.captured_at desc
    limit greatest(least(coalesce(p_limit, 200), 1000), 1);
end $$;

-- Same predicate as policy sync_devices_read_own_or_superadmin.
create or replace function public.wf_list_sync_devices(p_limit integer default 100)
returns table (id uuid, device_fingerprint text, status text, registered_at timestamptz, last_seen_at timestamptz, revoked_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then
    raise exception 'FORBIDDEN_SYNC_DEVICE_READ' using errcode = '42501';
  end if;
  return query
    select d.id, d.device_fingerprint, d.status, d.registered_at, d.last_seen_at, d.revoked_at
    from public.sync_devices d
    where d.user_id = public.current_app_user_id() or public.has_role('SUPER_ADMIN')
    order by d.last_seen_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

revoke all on function public.wf_list_resource_status_snapshots(integer) from public, anon;
revoke all on function public.wf_list_sync_devices(integer) from public, anon;
grant execute on function public.wf_list_resource_status_snapshots(integer) to authenticated;
grant execute on function public.wf_list_sync_devices(integer) to authenticated;

revoke all on table public.resource_status_snapshots from public, anon, authenticated;
revoke all on table public.sync_devices from public, anon, authenticated;
select jsonb_build_object(
 'samples_in_check', (select pg_get_constraintdef(oid) like '%''samples''%' from pg_constraint where conname='ck_import_blocks_regulated_records'),
 'direct_grants_left', (select count(*) from information_schema.role_table_grants where table_schema='public' and table_name in ('resource_status_snapshots','sync_devices') and grantee in ('PUBLIC','anon','authenticated')),
 'rpc_execute_auth', (has_function_privilege('authenticated','public.wf_list_sync_devices(integer)','execute') and has_function_privilege('authenticated','public.wf_list_resource_status_snapshots(integer)','execute')),
 'rpc_execute_anon', (has_function_privilege('anon','public.wf_list_sync_devices(integer)','execute') or has_function_privilege('anon','public.wf_list_resource_status_snapshots(integer)','execute'))
) as post_check;
ROLLBACK;
