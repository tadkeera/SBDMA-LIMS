-- =============================================================================
-- 0025 Wave 2, Station 2C-3 (cumulative, additive, read-only functions)
-- Read RPCs for the M05, M07 and M13 screens whose tables have no SELECT grant to authenticated (DEC-66, T-DB-09 unchanged).
-- Each function checks the role itself (wf_require_role). ANALYST sees only their own rows (DEC-68 pattern).
-- Not built here: any table that does not exist (params, SOP links, maintenance, qualification, column usage, schedules).
-- =============================================================================

-- True when the caller holds ANALYST and no other operational role (mirrors isAnalystOnly in web/lib/w1/core.ts).
create or replace function public.wf_is_analyst_only()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_role('ANALYST') and not (
    public.has_role('SUPER_ADMIN') or public.has_role('TRAINING_COORDINATOR') or public.has_role('QA_OFFICER')
    or public.has_role('DEPT_MANAGER') or public.has_role('LAB_DIRECTOR') or public.has_role('AUDITOR')
    or public.has_role('TECH_REVIEWER') or public.has_role('INSTRUMENT_OFFICER') or public.has_role('AUTH_APPROVER')
    or public.has_role('RECEPTION_OFFICER'));
$$;

-- PG-RES-CALIBRATION / PG-RES-CAL-SCHED / PG-RES-PROFILE (ANALYST not listed: department-scoped instrument view is a gap)
create or replace function public.wf_list_instrument_calibrations()
returns setof public.instrument_calibrations
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR', 'TECH_REVIEWER']);
  return query select c.* from public.instrument_calibrations c order by c.performed_at desc;
end $$;

-- PG-TRN-INST-AUTH
create or replace function public.wf_list_instrument_auths()
returns setof public.instrument_authorizations
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'INSTRUMENT_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'AUDITOR', 'ANALYST']);
  return query select a.* from public.instrument_authorizations a
    where not public.wf_is_analyst_only() or a.user_id = public.current_app_user_id()
    order by a.valid_from desc;
end $$;

-- PG-TRN-METHOD-AUTH
create or replace function public.wf_list_method_auths()
returns setof public.method_authorizations
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'QA_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'AUDITOR', 'ANALYST']);
  return query select m.* from public.method_authorizations m
    where not public.wf_is_analyst_only() or m.user_id = public.current_app_user_id()
    order by m.valid_from desc;
end $$;

-- PG-TRN-COMPETENCY
create or replace function public.wf_list_competencies()
returns setof public.competency_assessments
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return query select c.* from public.competency_assessments c
    where not public.wf_is_analyst_only() or c.user_id = public.current_app_user_id()
    order by c.assessed_at desc;
end $$;

-- PG-TRN-COURSES (ANALYST may view)
create or replace function public.wf_list_training_courses()
returns setof public.training_courses
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'AUDITOR']);
  return query select t.* from public.training_courses t order by t.code;
end $$;

-- PG-TRN-MATRIX / PG-TRN-EXPIRY
create or replace function public.wf_list_training_records()
returns setof public.training_records
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'QA_OFFICER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return query select r.* from public.training_records r
    where not public.wf_is_analyst_only() or r.user_id = public.current_app_user_id()
    order by r.completed_at desc;
end $$;

-- PG-RES-COLUMNS (read; the column register itself has no write function yet)
create or replace function public.wf_list_chromatography_columns()
returns setof public.chromatography_columns
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER', 'ANALYST', 'TECH_REVIEWER', 'DEPT_MANAGER', 'QA_OFFICER', 'AUDITOR']);
  return query select c.* from public.chromatography_columns c order by c.asset_code;
end $$;

-- PG-TST-ASSIGN / PG-TST-QUEUE / PG-TST-SCHEDULE (ANALYST sees own assignments only)
create or replace function public.wf_list_test_assignments()
returns setof public.test_assignments
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return query select t.* from public.test_assignments t
    where not public.wf_is_analyst_only() or t.analyst_id = public.current_app_user_id()
    order by t.created_at desc;
end $$;

revoke all on function public.wf_is_analyst_only() from public, anon;
grant execute on function public.wf_is_analyst_only() to authenticated;
revoke all on function public.wf_list_instrument_calibrations() from public, anon;
grant execute on function public.wf_list_instrument_calibrations() to authenticated;
revoke all on function public.wf_list_instrument_auths() from public, anon;
grant execute on function public.wf_list_instrument_auths() to authenticated;
revoke all on function public.wf_list_method_auths() from public, anon;
grant execute on function public.wf_list_method_auths() to authenticated;
revoke all on function public.wf_list_competencies() from public, anon;
grant execute on function public.wf_list_competencies() to authenticated;
revoke all on function public.wf_list_training_courses() from public, anon;
grant execute on function public.wf_list_training_courses() to authenticated;
revoke all on function public.wf_list_training_records() from public, anon;
grant execute on function public.wf_list_training_records() to authenticated;
revoke all on function public.wf_list_chromatography_columns() from public, anon;
grant execute on function public.wf_list_chromatography_columns() to authenticated;
revoke all on function public.wf_list_test_assignments() from public, anon;
grant execute on function public.wf_list_test_assignments() to authenticated;
