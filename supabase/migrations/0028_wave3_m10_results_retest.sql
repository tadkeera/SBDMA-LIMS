-- 0028 Wave 3, Station 3A, M10 (DEC-74). Additive only. Does not touch 0001..0027.
-- 1. Results (PG-LES-RESULTS, AT-06): the raw value is kept in value_numeric; the display value is the rounded
--    value (result_display_value), rounded by the parameter's rule (test_definitions.rounding_rule, decimal_places).
--    CUSTOM_SOP and a missing rule are refused (RULE_NOT_CONFIGURED): no rule is invented.
--    Spec comparison uses spec_compare_mode (RAW_VALUE or REPORTED_ROUNDED) against the approved spec version of the
--    assignment. A FAIL opens an OOS case (0027). Result rows are never updated.
-- 2. Retest (AT-08, BR-07, BR-12, FR-025): a retest needs a written reason and approval by DEPT_MANAGER or QA_OFFICER
--    recorded on the original run. The new run is a new test_runs row with retest_of_run_id. Earlier runs and results stay.

alter table public.test_results add column if not exists result_display_value text;
alter table public.test_results add column if not exists rounding_applied text;
alter table public.test_runs add column if not exists retest_of_run_id uuid references public.test_runs(id) on delete restrict;
alter table public.test_runs add column if not exists retest_reason text;
alter table public.test_runs add column if not exists retest_approved_by uuid references public.users(id) on delete restrict;
alter table public.test_runs add column if not exists retest_approved_at timestamptz;

-- ---------------------------------------------------------------------------
-- 1. Rounding (internal). HALF_UP = half away from zero (PostgreSQL round). HALF_EVEN = banker's rounding.
-- ---------------------------------------------------------------------------
create or replace function public.w3_round(p_value numeric, p_dp integer, p_rule text)
returns numeric
language plpgsql immutable set search_path = public
as $$
declare f numeric := power(10::numeric, p_dp); t numeric;
begin
  if p_rule = 'HALF_UP' then return round(p_value, p_dp); end if;
  if p_rule = 'TRUNCATE' then return trunc(p_value, p_dp); end if;
  if p_rule = 'HALF_EVEN' then
    t := trunc(p_value * f);
    if abs(p_value * f - t) = 0.5 then
      if mod(t, 2) = 0 then return t / f; else return (t + sign(p_value)) / f; end if;
    end if;
    return round(p_value, p_dp);
  end if;
  raise exception 'RULE_NOT_CONFIGURED' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- 2. Record a result (AT-06, AT-07)
-- ---------------------------------------------------------------------------
create or replace function public.wf_record_test_result(
  p_run_id uuid, p_test_definition_id uuid, p_value_numeric numeric, p_value_text text,
  p_qualifier text, p_unit_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  run public.test_runs; ta public.test_assignments; d public.test_definitions;
  uid uuid := public.current_app_user_id(); uname text;
  rounded numeric; disp text; rid uuid; lim public.specification_limits;
  cmp_val numeric; outcome text := null; oos uuid := null; vno integer;
begin
  perform public.wf_require_role(array['ANALYST', 'TECH_REVIEWER', 'DEPT_MANAGER', 'QA_OFFICER']);
  select * into run from public.test_runs where id = p_run_id;
  if not found then raise exception 'NOT_FOUND:run' using errcode = 'P0002'; end if;
  select * into ta from public.test_assignments where id = run.assignment_id;
  if public.wf_has_role(array['ANALYST']) and ta.analyst_id is distinct from uid then
    raise exception 'FORBIDDEN_SCOPE' using errcode = '42501';
  end if;
  if run.status is distinct from 'Running' then raise exception 'RUN_NOT_OPEN' using errcode = 'P0001'; end if;
  if ta.test_id is distinct from p_test_definition_id then raise exception 'TEST_NOT_ON_ASSIGNMENT' using errcode = 'P0001'; end if;
  select * into d from public.test_definitions where id = ta.test_id;
  select username into uname from public.users where id = uid;

  if d.result_type = 'NUMERIC' and p_value_numeric is not null then
    if d.rounding_rule is null or d.decimal_places is null then raise exception 'RULE_NOT_CONFIGURED' using errcode = 'P0001'; end if;
    rounded := public.w3_round(p_value_numeric, d.decimal_places, d.rounding_rule);
    disp := to_char(rounded, 'FM999999999999990' || case when d.decimal_places > 0 then '.' || repeat('0', d.decimal_places) else '' end);
  end if;

  select coalesce(max(version_no), 0) + 1 into vno from public.test_results where run_id = run.id and test_definition_id = d.id;
  insert into public.test_results (run_id, parameter, value_numeric, value_text, qualifier, entered_by, version_no,
                                   test_definition_id, unit_id, result_display_value, rounding_applied, created_by, updated_by)
  values (run.id, d.code, p_value_numeric, p_value_text, p_qualifier, uname, vno,
          d.id, p_unit_id, disp, d.rounding_rule, uid, uid)
  returning id into rid;

  -- Spec comparison (BETWEEN only; other comparators are not evaluated here).
  if d.result_type = 'NUMERIC' and p_value_numeric is not null and ta.spec_version_id is not null then
    select * into lim from public.specification_limits where spec_version_id = ta.spec_version_id and parameter = d.code;
    if found and lim.comparator = 'BETWEEN' then
      cmp_val := case when d.spec_compare_mode = 'REPORTED_ROUNDED' then rounded else p_value_numeric end;
      outcome := case when cmp_val between lim.lower and lim.upper then 'PASS' else 'FAIL' end;
    elsif found then
      outcome := 'NOT_EVALUATED';
    else
      outcome := 'NO_LIMIT';
    end if;
    if outcome = 'FAIL' then
      oos := public.wf_open_oos_case(rid, p_correlation);
    end if;
  end if;

  perform public.wf_audit('RESULT_RECORDED', 'test_results:' || rid, null,
    jsonb_build_object('run_id', run.id, 'raw', p_value_numeric, 'display', disp, 'spec_outcome', outcome), p_correlation);
  return jsonb_build_object('ok', true, 'result_id', rid, 'raw', p_value_numeric, 'display', disp,
                            'spec_outcome', outcome, 'oos_case_id', oos);
end $$;

-- ---------------------------------------------------------------------------
-- 3. Retest (AT-08)
-- ---------------------------------------------------------------------------
create or replace function public.wf_approve_retest(
  p_run_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare run public.test_runs; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER']);
  select * into run from public.test_runs where id = p_run_id;
  if not found then raise exception 'NOT_FOUND:run' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if run.retest_approved_by is not null then raise exception 'RETEST_ALREADY_APPROVED' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.test_results where run_id = p_run_id) then
    raise exception 'RUN_HAS_NO_RESULT' using errcode = 'P0001';
  end if;
  update public.test_runs
     set retest_reason = p_reason, retest_approved_by = uid, retest_approved_at = now(),
         updated_by = uid, updated_at = now(), version = version + 1
   where id = p_run_id;
  perform public.wf_audit('RETEST_APPROVED', 'test_runs:' || p_run_id, p_reason, null, p_correlation);
  return jsonb_build_object('ok', true, 'run_id', p_run_id);
end $$;

create or replace function public.wf_start_retest_run(
  p_original_run_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  orig public.test_runs; ta public.test_assignments; uid uuid := public.current_app_user_id();
  code text; n integer; rid uuid;
begin
  perform public.wf_require_role(array['ANALYST', 'DEPT_MANAGER', 'QA_OFFICER']);
  select * into orig from public.test_runs where id = p_original_run_id;
  if not found then raise exception 'NOT_FOUND:run' using errcode = 'P0002'; end if;
  select * into ta from public.test_assignments where id = orig.assignment_id;
  if public.wf_has_role(array['ANALYST']) and ta.analyst_id is distinct from uid then
    raise exception 'FORBIDDEN_SCOPE' using errcode = '42501';
  end if;
  if orig.retest_approved_by is null then
    code := 'RETEST_NOT_APPROVED';
  elsif exists (select 1 from public.test_runs where retest_of_run_id = p_original_run_id) then
    code := 'RETEST_ALREADY_STARTED';
  else
    -- Qualification of the assigned analyst and the instrument (same rules as a first run).
    code := public.w2_qualification_block_reason(ta.analyst_id, ta.method_version_id, ta.test_id, orig.instrument_id);
    if code is null and orig.instrument_id is not null then
      code := public.w2_instrument_block_reason(orig.instrument_id);
    end if;
  end if;
  if code is not null then
    perform public.wf_audit('RETEST_REFUSED', 'test_runs:' || p_original_run_id, code, null, p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;
  select coalesce(max(run_no), 0) + 1 into n from public.test_runs where assignment_id = ta.id;
  insert into public.test_runs (assignment_id, start, status, run_no, instrument_id, retest_of_run_id, created_by, updated_by)
  values (ta.id, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'Running', n,
          orig.instrument_id, p_original_run_id, uid, uid)
  returning id into rid;
  perform public.wf_audit('RETEST_RUN_STARTED', 'test_runs:' || rid, null,
    jsonb_build_object('original_run_id', p_original_run_id, 'run_no', n), p_correlation);
  return jsonb_build_object('ok', true, 'run_id', rid, 'run_no', n, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 4. Grants
-- ---------------------------------------------------------------------------
revoke all on function public.w3_round(numeric, integer, text) from public, anon, authenticated;
revoke all on function public.wf_record_test_result(uuid,uuid,numeric,text,text,uuid,uuid) from public, anon;
revoke all on function public.wf_approve_retest(uuid,text,uuid) from public, anon;
revoke all on function public.wf_start_retest_run(uuid,uuid) from public, anon;
grant execute on function public.wf_record_test_result(uuid,uuid,numeric,text,text,uuid,uuid) to authenticated;
grant execute on function public.wf_approve_retest(uuid,text,uuid) to authenticated;
grant execute on function public.wf_start_retest_run(uuid,uuid) to authenticated;
