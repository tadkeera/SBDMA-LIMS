BEGIN;
-- Migration 0050 (Wave 6, Station 6A, DEC-101). Cumulative; 0001-0049 are not modified.
-- Owner feedback on 0048: PG-OFF-STATUS needs all-device visibility for SUPER_ADMIN, QA_OFFICER and AUDITOR.
-- Every authenticated user still sees their own devices (auth/sessions keeps working).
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
    where d.user_id = public.current_app_user_id()
       or public.has_role('SUPER_ADMIN')
       or public.has_role('QA_OFFICER')
       or public.has_role('AUDITOR')
    order by d.last_seen_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

revoke all on function public.wf_list_sync_devices(integer) from public, anon;
grant execute on function public.wf_list_sync_devices(integer) to authenticated;
select jsonb_build_object('sync_devices_fn_has_qa', (select pg_get_functiondef('public.wf_list_sync_devices(integer)'::regprocedure) like '%QA_OFFICER%'), 'exec_auth', has_function_privilege('authenticated','public.wf_list_sync_devices(integer)','execute'), 'exec_anon', has_function_privilege('anon','public.wf_list_sync_devices(integer)','execute'), 'direct_grants_sync_devices', (select count(*) from information_schema.role_table_grants where table_schema='public' and table_name='sync_devices' and grantee in ('PUBLIC','anon','authenticated'))) as post_check;
ROLLBACK;
