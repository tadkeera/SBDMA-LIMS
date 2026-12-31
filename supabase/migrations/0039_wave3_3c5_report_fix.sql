-- 0039 · Wave 3, Station 3C-5 fix (UNPLANNED migration, flagged in WAVE3_3C5_REPORT, DEC-82).
-- Defect in wf_stability_report (0038): the PL/pgSQL variable `s` and the query alias `s` clash, so `s.protocol_uuid`
-- is ambiguous and the RPC fails for every existing study (found by the 3C-5 write cycle, not by the empty-state check).
-- Fix: rename the variable and the output variable. Behaviour is otherwise unchanged. Additive: create or replace only,
-- no table change, no new grant beyond the existing EXECUTE for authenticated.
create or replace function public.wf_stability_report(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare sd public.stability_studies; res jsonb;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'AUTH_APPROVER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR']);
  select * into sd from public.stability_studies where id = p_study_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select jsonb_build_object(
    'study_id', sd.id, 'study_status', sd.status,
    'protocol_code', p.protocol_code, 'protocol_status', p.status,
    'batch_no', b.batch_no, 'product_code', pr.code,
    'timepoints_total', (select count(*) from public.stability_timepoints t where t.study_id = sd.id),
    'timepoints_scheduled', (select count(*) from public.stability_timepoints t where t.study_id = sd.id and t.status = 'Scheduled'),
    'timepoints_pulled', (select count(*) from public.stability_timepoints t where t.study_id = sd.id and t.status = 'Pulled'),
    'last_pulled_at', (select max(t.pulled_at) from public.stability_timepoints t where t.study_id = sd.id),
    'results_numeric', (select count(*) from public.stability_timepoints t
                          join public.test_assignments a on a.sample_id = t.sample_id
                          join public.test_runs r on r.assignment_id = a.id
                          join public.test_results rs on rs.run_id = r.id
                         where t.study_id = sd.id and t.status = 'Pulled'),
    'approval', 'DEFERRED_WAVE4_M11_M12',
    'rule_status', 'PROVISIONAL_GAP11'
  ) into res
    from public.stability_studies x
    left join public.stability_protocols p on p.id = x.protocol_uuid
    left join public.products pr on pr.id = x.product_id
    left join public.batches b on b.id = x.batch_id
   where x.id = p_study_id;
  return res;
end $$;

revoke all on function public.wf_stability_report(uuid) from public, anon;
grant execute on function public.wf_stability_report(uuid) to authenticated;
