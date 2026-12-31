-- 0033 · Wave 3 Station 3C-3 (M10 lab execution reads, DEC-67 / DEC-71).
-- Additive only: two role-checked read functions. No table, grant or existing function is changed.
-- Scope (same rule as wf_list_test_assignments): ANALYST sees only runs and results on assignments where analyst_id = own user.
-- Direct SELECT on these tables stays closed for authenticated; the browser reads through /api/v1/wf3 only.

create or replace function public.wf_list_test_runs(p_assignment_id uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select r.id, r.assignment_id, r.run_no, r.status, r.start, r.end, r.instrument_id,
             r.retest_of_run_id, r.retest_reason, r.retest_approved_at, r.created_at,
             (select count(*) from public.test_results res where res.run_id = r.id) as result_count
        from public.test_runs r
        join public.test_assignments a on a.id = r.assignment_id
       where (p_assignment_id is null or r.assignment_id = p_assignment_id)
         and (not public.wf_is_analyst_only() or a.analyst_id = public.current_app_user_id())
    ) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_test_results(p_run_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  if not exists (
    select 1 from public.test_runs r join public.test_assignments a on a.id = r.assignment_id
     where r.id = p_run_id and (not public.wf_is_analyst_only() or a.analyst_id = public.current_app_user_id())
  ) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select res.id, res.run_id, res.parameter, res.value_numeric, res.value_text, res.qualifier,
             res.unit_id, res.result_display_value, res.rounding_applied, res.version_no, res.created_at,
             td.code as test_code, td.name as test_name
        from public.test_results res
        left join public.test_definitions td on td.id = res.test_definition_id
       where res.run_id = p_run_id
    ) x), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array['wf_list_test_runs(uuid)', 'wf_list_test_results(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
