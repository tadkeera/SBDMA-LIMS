-- Migration 0035 · Wave 3 Station 3C-2 · closes GAP-3A-DIRECT-SELECT (DEC-75)
-- Adds read RPCs that mirror the existing RLS read rules, then revokes direct SELECT
-- for `authenticated` on the five sensitive tables. units_of_measure keeps SELECT (F8).
-- Migrations 0001-0034 are not modified. Additive only (DEC-67).
--
-- RLS rules mirrored (from pg_policies, read before writing this file):
--   capa_actions          : has_perm('view')
--   calculation_versions  : has_perm('view') and not ANALYST and not AI_SERVICE
--   quality_events        : has_perm('view') and analyst_can_see_sample(sample_id)
--   oos_cases             : has_perm('view') and not AI_SERVICE (read via wf_list_oos_cases, 0027)
--   deviations            : has_perm('view') (read via wf_list_deviations, 0027)
-- investigation_actions has no policy and no grant, so a read RPC is the only read path.

-- 1. CAPA actions (PG-QLT-CAPA, PG-QLT-CAPA-EFF, PG-QLT-ACTIONS-adjacent, dash/oos)
create or replace function public.wf_list_capa_actions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not public.has_perm('view') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select id, deviation_id, action, owner_id, due_date, status, created_at from public.capa_actions) x), '[]'::jsonb);
end $$;

-- 2. Calculation versions (dash/kpi). Same exclusions as the RLS policy.
create or replace function public.wf_list_calculation_versions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not public.has_perm('view') or public.has_role('ANALYST') or public.has_role('AI_SERVICE') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.code, x.version_no) from (
      select id, code, version_no, status, approved_at from public.calculation_versions) x), '[]'::jsonb);
end $$;

-- 3. Quality events (dash/oos). Analyst scope through analyst_can_see_sample, as in the RLS policy.
create or replace function public.wf_list_quality_events()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not public.has_perm('view') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select q.id, q.type, q.sample_id, q.assignment_id, q.severity, q.status, q.created_at
        from public.quality_events q
       where public.analyst_can_see_sample(q.sample_id)) x), '[]'::jsonb);
end $$;

-- 4. Investigation actions for one OOS case (PG-QLT-OOS-INV, PG-QLT-ACTIONS). ANALYST is refused.
create or replace function public.wf_list_investigation_actions(p_oos_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not public.has_perm('view') or public.has_role('ANALYST') or public.has_role('AI_SERVICE') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select a.id, a.oos_id, a.action_type, a.owner, a.due_date, a.outcome, a.created_at
        from public.investigation_actions a
        join public.oos_cases o on o.id = a.oos_id
        join public.quality_events q on q.id = o.quality_event_id
       where (p_oos_id is null or a.oos_id = p_oos_id)
         and public.analyst_can_see_sample(q.sample_id)) x), '[]'::jsonb);
end $$;

-- Execute: authenticated only (no anon, no public).
revoke all on function public.wf_list_capa_actions() from public, anon;
revoke all on function public.wf_list_calculation_versions() from public, anon;
revoke all on function public.wf_list_quality_events() from public, anon;
revoke all on function public.wf_list_investigation_actions(uuid) from public, anon;
grant execute on function public.wf_list_capa_actions() to authenticated;
grant execute on function public.wf_list_calculation_versions() to authenticated;
grant execute on function public.wf_list_quality_events() to authenticated;
grant execute on function public.wf_list_investigation_actions(uuid) to authenticated;

-- 5. Close GAP-3A-DIRECT-SELECT: remove direct SELECT for authenticated on the five sensitive tables.
revoke select on public.oos_cases, public.deviations, public.capa_actions,
                 public.quality_events, public.calculation_versions from authenticated;

