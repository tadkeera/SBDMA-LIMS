-- 0038 · Wave 3, Station 3C-5 (M09 stability reads and derived outputs, DEC-67 / DEC-74).
-- Additive only: role-checked read functions (jsonb). No table, grant or existing function is changed.
-- Writes already exist (0030). Direct SELECT on M09 tables stays closed for authenticated.
-- ANALYST is fail-closed on protocols, studies, timepoints, schedule, trends and reports (GAP-3C1-ANALYST-SCOPE,
-- owner decision 3C-4 close). ANALYST may read chambers, conditions and batches (view), and results only on
-- assignments where analyst_id = own user (same rule as wf_list_test_results).
-- Trends and reports are derived, read-only, PROVISIONAL (GAP-11). No shelf-life estimate and no approval block
-- (Wave 4, M11/M12).

create or replace function public.wf_list_stability_protocols()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'AUTH_APPROVER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
    select p.id, p.protocol_code, p.title, p.study_type, p.version_label, p.status, p.document_id,
           p.approved_at, p.created_at, p.version,
           (select count(*) from public.stability_studies s where s.protocol_uuid = p.id) as study_count
      from public.stability_protocols p) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_stability_chambers()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.chamber_code) from (
    select c.id, c.chamber_code, c.name, c.status, c.temp_target_c, c.temp_tolerance_c, c.rh_target_pct,
           c.rh_tolerance_pct, c.instrument_id, c.version, c.updated_at
      from public.stability_chambers c) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_stability_conditions()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.code) from (
    select k.id, k.code, k.label_en, k.ich_zone, k.temp_c, k.rh_pct, k.chamber_id, k.is_active, k.version,
           c.chamber_code
      from public.stability_conditions k left join public.stability_chambers c on c.id = k.chamber_id) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_stability_studies()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
    select s.id, s.status, s.product_id, s.batch_id, s.protocol_uuid, s.version, s.created_at,
           p.protocol_code, p.version_label as protocol_version, p.status as protocol_status,
           pr.code as product_code, b.batch_no,
           (select count(*) from public.stability_timepoints t where t.study_id = s.id) as timepoint_count,
           (select count(*) from public.stability_timepoints t where t.study_id = s.id and t.status = 'Pulled') as pulled_count
      from public.stability_studies s
      left join public.stability_protocols p on p.id = s.protocol_uuid
      left join public.products pr on pr.id = s.product_id
      left join public.batches b on b.id = s.batch_id) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_stability_timepoints(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'RECEPTION_OFFICER', 'TECH_REVIEWER', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from (
    select t.id, t.study_id, t.target, t.status, t.chamber_id, t.condition_uuid, t.sample_id, t.actual_date,
           t.pulled_at, t.version, t.created_at, c.chamber_code, k.code as condition_code
      from public.stability_timepoints t
      left join public.stability_chambers c on c.id = t.chamber_id
      left join public.stability_conditions k on k.id = t.condition_uuid
     where p_study_id is null or t.study_id = p_study_id) x), '[]'::jsonb);
end $$;

-- Samples of the study batch that can be pulled (the 0030 rule refuses anything else).
create or replace function public.wf_list_stability_pull_candidates(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'RECEPTION_OFFICER']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.sample_no) from (
    select smp.id, smp.sample_no, smp.status, smp.type
      from public.stability_studies s join public.samples smp on smp.batch_id = s.batch_id
     where s.id = p_study_id) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_stability_batches()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'RECEPTION_OFFICER', 'TECH_REVIEWER', 'AUDITOR', 'ANALYST']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.batch_no) from (
    select b.id, b.batch_no, b.mfg_date, b.expiry_date, pr.code as product_code,
           (select count(*) from public.stability_studies s where s.batch_id = b.id) as study_count
      from public.batches b left join public.products pr on pr.id = b.product_id) x), '[]'::jsonb);
end $$;

-- Scheduled timepoints of Active studies (no due date exists in the schema; see report).
create or replace function public.wf_list_stability_schedule()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.study_id, x.created_at) from (
    select t.id, t.study_id, t.target, t.status, t.created_at, s.status as study_status,
           p.protocol_code, b.batch_no, c.chamber_code, k.code as condition_code
      from public.stability_timepoints t
      join public.stability_studies s on s.id = t.study_id
      left join public.stability_protocols p on p.id = s.protocol_uuid
      left join public.batches b on b.id = s.batch_id
      left join public.stability_chambers c on c.id = t.chamber_id
      left join public.stability_conditions k on k.id = t.condition_uuid
     where t.status = 'Scheduled' and s.status = 'Active') x), '[]'::jsonb);
end $$;

-- Results of pulled timepoints of one study. ANALYST: only assignments where analyst_id = own user.
create or replace function public.wf_list_stability_results(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'TECH_REVIEWER', 'DEPT_MANAGER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.pulled_at, x.test_code, x.parameter) from (
    select t.id as timepoint_id, t.target, t.pulled_at, t.sample_id, a.id as assignment_id, r.run_no, r.status as run_status,
           res.id as result_id, res.parameter, res.value_numeric, res.value_text, res.result_display_value,
           td.code as test_code, u.code as unit_code
      from public.stability_timepoints t
      join public.test_assignments a on a.sample_id = t.sample_id
      join public.test_runs r on r.assignment_id = a.id
      join public.test_results res on res.run_id = r.id
      left join public.test_definitions td on td.id = res.test_definition_id
      left join public.units_of_measure u on u.id = res.unit_id
     where t.study_id = p_study_id and t.status = 'Pulled'
       and (not public.wf_is_analyst_only() or a.analyst_id = public.current_app_user_id())) x), '[]'::jsonb);
end $$;

-- Derived trend series per study, test and parameter (numeric results only). Read only, PROVISIONAL (GAP-11).
create or replace function public.wf_stability_trends(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'TECH_REVIEWER', 'DEPT_MANAGER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']);
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.test_code, x.parameter) from (
    select td.code as test_code, res.parameter, u.code as unit_code,
           jsonb_agg(jsonb_build_object('timepoint', t.target, 'pulled_at', t.pulled_at, 'value', res.value_numeric,
                                        'run_status', r.status) order by t.pulled_at) as points,
           count(*) as point_count
      from public.stability_timepoints t
      join public.test_assignments a on a.sample_id = t.sample_id
      join public.test_runs r on r.assignment_id = a.id
      join public.test_results res on res.run_id = r.id
      left join public.test_definitions td on td.id = res.test_definition_id
      left join public.units_of_measure u on u.id = res.unit_id
     where t.study_id = p_study_id and t.status = 'Pulled' and res.value_numeric is not null
     group by td.code, res.parameter, u.code) x), '[]'::jsonb);
end $$;

-- Derived study report: counts and dates only. No approval block (Wave 4, M11/M12). Read only.
create or replace function public.wf_stability_report(p_study_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s public.stability_studies; out jsonb;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'AUTH_APPROVER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR']);
  select * into s from public.stability_studies where id = p_study_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select jsonb_build_object(
    'study_id', s.id, 'study_status', s.status,
    'protocol_code', p.protocol_code, 'protocol_status', p.status,
    'batch_no', b.batch_no, 'product_code', pr.code,
    'timepoints_total', (select count(*) from public.stability_timepoints t where t.study_id = s.id),
    'timepoints_scheduled', (select count(*) from public.stability_timepoints t where t.study_id = s.id and t.status = 'Scheduled'),
    'timepoints_pulled', (select count(*) from public.stability_timepoints t where t.study_id = s.id and t.status = 'Pulled'),
    'last_pulled_at', (select max(t.pulled_at) from public.stability_timepoints t where t.study_id = s.id),
    'results_numeric', (select count(*) from public.stability_timepoints t
                          join public.test_assignments a on a.sample_id = t.sample_id
                          join public.test_runs r on r.assignment_id = a.id
                          join public.test_results res on res.run_id = r.id
                         where t.study_id = s.id and t.status = 'Pulled'),
    'approval', 'DEFERRED_WAVE4_M11_M12',
    'rule_status', 'PROVISIONAL_GAP11'
  ) into out
    from public.stability_studies s
    left join public.stability_protocols p on p.id = s.protocol_uuid
    left join public.products pr on pr.id = s.product_id
    left join public.batches b on b.id = s.batch_id
   where s.id = p_study_id;
  return out;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'wf_list_stability_protocols()', 'wf_list_stability_chambers()', 'wf_list_stability_conditions()',
    'wf_list_stability_studies()', 'wf_list_stability_timepoints(uuid)', 'wf_list_stability_pull_candidates(uuid)',
    'wf_list_stability_batches()', 'wf_list_stability_schedule()', 'wf_list_stability_results(uuid)',
    'wf_stability_trends(uuid)', 'wf_stability_report(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
