-- 0017: Wave 1 read paths (Station 1C). Additive only. No existing row or write RPC changes.
-- Why: the W1 pages read through the signed-in user's session (RLS applies). The tables below had RLS
-- disabled and no SELECT grant for authenticated, so those reads were refused. This migration enables RLS,
-- adds role-scoped SELECT policies and grants SELECT. All writes still go through the SECURITY DEFINER RPCs.
-- Requester identity (requesters) is blinded for ANALYST at the database level (BR-15).

-- 1. Enable RLS (deny by default), then add policies.
do $$
declare t text;
begin
  foreach t in array array[
    'custody_events','custody_acknowledgements','sample_movements','sample_containers','sample_aliquots',
    'test_assignments','locations','sites','requesters','departments','batches','units_of_measure',
    'custody_condition_codes','sync_devices','oos_cases','analyst_capacity_snapshots',
    'resource_status_snapshots','bottleneck_observations','calculation_versions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- 2. Reference and operational tables: any role with the view permission (the approved page roles narrow the UI).
do $$
declare t text;
begin
  foreach t in array array[
    'sample_movements','sample_containers','sample_aliquots','test_assignments','locations','sites','departments',
    'batches','units_of_measure','custody_condition_codes','oos_cases','analyst_capacity_snapshots',
    'resource_status_snapshots','bottleneck_observations','calculation_versions','custody_acknowledgements'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_read_view', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.has_perm(''view''))', t || '_read_view', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- 3. Requesters: identity is hidden from ANALYST (BR-15, blinding at database level).
drop policy if exists requesters_read_view on public.requesters;
create policy requesters_read_view on public.requesters for select to authenticated
  using (public.has_perm('view') and not public.has_role('ANALYST'));
grant select on public.requesters to authenticated;

-- 4. Custody events: an analyst sees only events where they are the sender or the recipient.
drop policy if exists custody_events_read_view on public.custody_events;
create policy custody_events_read_view on public.custody_events for select to authenticated
  using (public.has_perm('view') and (not public.has_role('ANALYST')
         or to_user_id = public.current_app_user_id() or from_user_id = public.current_app_user_id()));
grant select on public.custody_events to authenticated;

-- 5. Sync devices: own devices only, SUPER_ADMIN sees all (PG-AUTH-SESSIONS).
drop policy if exists sync_devices_read_own_or_superadmin on public.sync_devices;
create policy sync_devices_read_own_or_superadmin on public.sync_devices for select to authenticated
  using (user_id = public.current_app_user_id() or public.has_role('SUPER_ADMIN'));
grant select on public.sync_devices to authenticated;

-- 6. Handover recipients for the custody form. Returns only what the form needs (no roles of other users, no email).
create or replace function public.wf_handover_recipients()
returns table (user_id uuid, username text, display_name text, role_code text)
language sql stable security definer set search_path = public as $$
  select u.id, u.username, u.display_name, r.code
  from public.users u
  join public.user_roles ur on ur.user_id = u.id
  join public.roles r on r.id = ur.role_id
  where u.status = 'Active'
    and u.id is distinct from public.current_app_user_id()
    and r.code in ('RECEPTION_OFFICER','DEPT_MANAGER','ANALYST')
    and public.has_perm('edit')
  order by u.display_name, r.code
$$;
revoke all on function public.wf_handover_recipients() from public, anon;
grant execute on function public.wf_handover_recipients() to authenticated;
