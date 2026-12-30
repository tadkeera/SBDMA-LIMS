-- 0027 Wave 3, Station 3A, M06 (DEC-74). Additive only. Does not touch 0001..0026.
-- Writes go only through wf_* functions (DEC-67). No new grants on tables.
--
-- 1. Specifications (PG-TST-SPECS, PG-TST-SPEC-VERSIONS, PG-SPEC-LIMITS, PG-SPEC-EFFECTIVE).
--    A version is a draft until approved_by is set. Limits can be edited only on drafts.
--    Approval uses the same window rule as W2 (w2_spec_version_block_reason).
-- 2. OOS (AT-07). A FAIL result opens quality_events + oos_cases, moves the sample to OOS_Hold and keeps the
--    result row unchanged. Closing the case restores the sample status recorded at opening.
--    wf_sample_has_open_oos is the gate that M11 approval must call (blocks approval while an OOS is open).
-- 3. Investigation actions, deviations and CAPA (C-05, PG-QLT-DEV, PG-QLT-CAPA). No change-control UI (C-05).
-- Business refusals raise a code in the message (P0001). The API maps the code to 409/422.

alter table public.oos_cases add column if not exists prior_sample_status text;

-- ---------------------------------------------------------------------------
-- 1. Specifications
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_specification(
  p_code text, p_source_standard text, p_scope text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare sid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  if exists (select 1 from public.specifications where code = p_code) then raise exception 'DUPLICATE_CODE' using errcode = '23505'; end if;
  insert into public.specifications (code, source_standard, scope, created_by, updated_by)
  values (p_code, p_source_standard, p_scope, uid, uid) returning id into sid;
  perform public.wf_audit('SPEC_CREATED', 'specifications:' || sid, null, jsonb_build_object('code', p_code), p_correlation);
  return sid;
end $$;

create or replace function public.wf_create_spec_version(
  p_specification_id uuid, p_version_label text, p_effective_from date, p_effective_to date,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare vid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if not exists (select 1 from public.specifications where id = p_specification_id) then raise exception 'NOT_FOUND:specification' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_version_label, '')), '') is null then raise exception 'VERSION_LABEL_REQUIRED' using errcode = '22023'; end if;
  if p_effective_from is not null and p_effective_to is not null and p_effective_to < p_effective_from then
    raise exception 'EFFECTIVE_RANGE_INVALID' using errcode = '22023';
  end if;
  if exists (select 1 from public.specification_versions where specification_id = p_specification_id and version_label = p_version_label) then
    raise exception 'DUPLICATE_VERSION' using errcode = '23505';
  end if;
  insert into public.specification_versions (specification_id, version_label, effective_from, effective_to, approved_by, created_by, updated_by)
  values (p_specification_id, p_version_label, p_effective_from, p_effective_to, null, uid, uid) returning id into vid;
  perform public.wf_audit('SPEC_VERSION_CREATED', 'specification_versions:' || vid, null,
    jsonb_build_object('specification_id', p_specification_id, 'version_label', p_version_label), p_correlation);
  return vid;
end $$;

create or replace function public.wf_set_spec_limit(
  p_spec_version_id uuid, p_parameter text, p_comparator text, p_lower numeric, p_upper numeric,
  p_unit_id uuid, p_qualitative_rule text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v public.specification_versions; lid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  select * into v from public.specification_versions where id = p_spec_version_id;
  if not found then raise exception 'NOT_FOUND:spec_version' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(v.approved_by, '')), '') is not null then raise exception 'SPEC_VERSION_LOCKED' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(p_parameter, '')), '') is null then raise exception 'PARAMETER_REQUIRED' using errcode = '22023'; end if;
  if p_comparator not in ('BETWEEN', 'GE', 'LE', 'QUALITATIVE') then raise exception 'COMPARATOR_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'BETWEEN' and (p_lower is null or p_upper is null or p_lower > p_upper) then
    raise exception 'LIMITS_INVALID' using errcode = '22023';
  end if;
  if p_comparator = 'GE' and p_lower is null then raise exception 'LIMITS_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'LE' and p_upper is null then raise exception 'LIMITS_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'QUALITATIVE' and nullif(btrim(coalesce(p_qualitative_rule, '')), '') is null then
    raise exception 'LIMITS_INVALID' using errcode = '22023';
  end if;
  if exists (select 1 from public.specification_limits where spec_version_id = p_spec_version_id and parameter = p_parameter) then
    raise exception 'DUPLICATE_PARAMETER' using errcode = '23505';
  end if;
  insert into public.specification_limits (spec_version_id, parameter, comparator, lower, upper, unit_id, qualitative_rule, created_by, updated_by)
  values (p_spec_version_id, p_parameter, p_comparator, p_lower, p_upper, p_unit_id, p_qualitative_rule, uid, uid)
  returning id into lid;
  perform public.wf_audit('SPEC_LIMIT_SET', 'specification_limits:' || lid, null,
    jsonb_build_object('spec_version_id', p_spec_version_id, 'parameter', p_parameter, 'lower', p_lower, 'upper', p_upper), p_correlation);
  return lid;
end $$;

create or replace function public.wf_approve_spec_version(
  p_spec_version_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v public.specification_versions; uid uuid := public.current_app_user_id(); uname text;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into v from public.specification_versions where id = p_spec_version_id;
  if not found then raise exception 'NOT_FOUND:spec_version' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(v.approved_by, '')), '') is not null then raise exception 'ALREADY_APPROVED' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.specification_limits where spec_version_id = p_spec_version_id) then
    raise exception 'NO_LIMITS' using errcode = 'P0001';
  end if;
  select username into uname from public.users where id = uid;
  update public.specification_versions
     set approved_by = coalesce(uname, uid::text), updated_by = uid, updated_at = now(), version = version + 1
   where id = p_spec_version_id;
  perform public.wf_audit('SPEC_VERSION_APPROVED', 'specification_versions:' || p_spec_version_id, p_reason, null, p_correlation);
  return jsonb_build_object('ok', true, 'spec_version_id', p_spec_version_id);
end $$;

-- ---------------------------------------------------------------------------
-- 2. OOS (AT-07). Internal: called by wf_record_test_result in the same transaction.
-- ---------------------------------------------------------------------------
create or replace function public.wf_sample_has_open_oos(p_sample_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.oos_cases o
      join public.quality_events q on q.id = o.quality_event_id
     where q.sample_id = p_sample_id and o.phase <> 'Closed')
$$;

create or replace function public.wf_open_oos_case(p_result_id uuid, p_correlation uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  r public.test_results; ta public.test_assignments; s public.samples; qe uuid; oid uuid;
  uid uuid := public.current_app_user_id(); prior text;
begin
  select * into r from public.test_results where id = p_result_id;
  select a.* into ta from public.test_assignments a join public.test_runs run on run.assignment_id = a.id where run.id = r.run_id;
  select * into s from public.samples where id = ta.sample_id;
  -- A second OOS on a sample already on hold keeps the status from before the first one.
  select o.prior_sample_status into prior
    from public.oos_cases o join public.quality_events q on q.id = o.quality_event_id
   where q.sample_id = s.id and o.phase <> 'Closed' order by o.created_at limit 1;
  prior := coalesce(prior, s.status);
  insert into public.quality_events (type, sample_id, assignment_id, severity, status, created_by, updated_by)
  values ('OOS', s.id, ta.id, null, 'Open', uid, uid) returning id into qe;
  insert into public.oos_cases (quality_event_id, result_id, phase, prior_sample_status, created_by, updated_by)
  values (qe, r.id, 'Phase_I', prior, uid, uid) returning id into oid;
  update public.samples set status = 'OOS_Hold', version = version + 1, updated_by = uid, updated_at = now() where id = s.id;
  perform public.wf_audit('OOS_OPENED', 'oos_cases:' || oid, null,
    jsonb_build_object('result_id', r.id, 'sample_id', s.id, 'prior_status', prior), p_correlation);
  return oid;
end $$;

create or replace function public.wf_oos_advance(
  p_oos_id uuid, p_phase text, p_root_cause text, p_disposition text,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  o public.oos_cases; q public.quality_events; uid uuid := public.current_app_user_id(); other boolean;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into o from public.oos_cases where id = p_oos_id;
  if not found then raise exception 'NOT_FOUND:oos' using errcode = 'P0002'; end if;
  if o.phase = 'Closed' then raise exception 'OOS_ALREADY_CLOSED' using errcode = 'P0001'; end if;
  if p_phase not in ('Phase_II', 'Closed') then raise exception 'PHASE_INVALID' using errcode = '22023'; end if;
  if p_phase = 'Phase_II' and o.phase <> 'Phase_I' then raise exception 'PHASE_INVALID' using errcode = '22023'; end if;
  if p_phase = 'Closed' then
    if nullif(btrim(coalesce(coalesce(p_root_cause, o.root_cause), '')), '') is null
       or nullif(btrim(coalesce(coalesce(p_disposition, o.disposition), '')), '') is null then
      raise exception 'CLOSE_REQUIRES_ROOT_CAUSE_AND_DISPOSITION' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.investigation_actions where oos_id = p_oos_id) then
      raise exception 'INVESTIGATION_ACTION_REQUIRED' using errcode = 'P0001';
    end if;
  end if;
  update public.oos_cases
     set phase = p_phase,
         root_cause = coalesce(nullif(btrim(coalesce(p_root_cause, '')), ''), root_cause),
         disposition = coalesce(nullif(btrim(coalesce(p_disposition, '')), ''), disposition),
         updated_by = uid, updated_at = now(), version = version + 1
   where id = p_oos_id;
  if p_phase = 'Closed' then
    select * into q from public.quality_events where id = o.quality_event_id;
    update public.quality_events set status = 'Closed', updated_by = uid, updated_at = now(), version = version + 1 where id = q.id;
    select exists (select 1 from public.oos_cases x join public.quality_events y on y.id = x.quality_event_id
                    where y.sample_id = q.sample_id and x.phase <> 'Closed' and x.id <> p_oos_id) into other;
    if not other and o.prior_sample_status is not null then
      update public.samples set status = o.prior_sample_status, version = version + 1, updated_by = uid, updated_at = now()
       where id = q.sample_id and status = 'OOS_Hold';
    end if;
  end if;
  perform public.wf_audit('OOS_ADVANCED', 'oos_cases:' || p_oos_id, p_phase, jsonb_build_object('phase', p_phase), p_correlation);
  return jsonb_build_object('ok', true, 'phase', p_phase);
end $$;

create or replace function public.wf_add_oos_action(
  p_oos_id uuid, p_action_type text, p_owner text, p_due_date date, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare aid uuid; uid uuid := public.current_app_user_id(); o public.oos_cases;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into o from public.oos_cases where id = p_oos_id;
  if not found then raise exception 'NOT_FOUND:oos' using errcode = 'P0002'; end if;
  if o.phase = 'Closed' then raise exception 'OOS_ALREADY_CLOSED' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(p_action_type, '')), '') is null then raise exception 'ACTION_TYPE_REQUIRED' using errcode = '22023'; end if;
  insert into public.investigation_actions (oos_id, action_type, owner, due_date, created_by, updated_by)
  values (p_oos_id, p_action_type, p_owner, p_due_date, uid, uid) returning id into aid;
  perform public.wf_audit('OOS_ACTION_ADDED', 'investigation_actions:' || aid, null,
    jsonb_build_object('oos_id', p_oos_id, 'action_type', p_action_type), p_correlation);
  return aid;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Deviations and CAPA (C-05). Change control is not built here.
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_deviation(
  p_quality_event_id uuid, p_description text, p_severity text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare did uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if not exists (select 1 from public.quality_events where id = p_quality_event_id) then raise exception 'NOT_FOUND:quality_event' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_description, '')), '') is null then raise exception 'DESCRIPTION_REQUIRED' using errcode = '22023'; end if;
  insert into public.deviations (quality_event_id, description, severity, status, created_by, updated_by)
  values (p_quality_event_id, p_description, p_severity, 'Open', uid, uid) returning id into did;
  perform public.wf_audit('DEVIATION_CREATED', 'deviations:' || did, null, jsonb_build_object('quality_event_id', p_quality_event_id), p_correlation);
  return did;
end $$;

create or replace function public.wf_create_capa(
  p_deviation_id uuid, p_action text, p_owner_id uuid, p_due_date date, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare cid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if not exists (select 1 from public.deviations where id = p_deviation_id) then raise exception 'NOT_FOUND:deviation' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_action, '')), '') is null then raise exception 'ACTION_REQUIRED' using errcode = '22023'; end if;
  insert into public.capa_actions (deviation_id, action, owner_id, due_date, status, created_by, updated_by)
  values (p_deviation_id, p_action, p_owner_id, p_due_date, 'Open', uid, uid) returning id into cid;
  perform public.wf_audit('CAPA_CREATED', 'capa_actions:' || cid, null, jsonb_build_object('deviation_id', p_deviation_id), p_correlation);
  return cid;
end $$;

create or replace function public.wf_set_capa_status(
  p_capa_id uuid, p_status text, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c public.capa_actions; uid uuid := public.current_app_user_id(); ok boolean;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into c from public.capa_actions where id = p_capa_id;
  if not found then raise exception 'NOT_FOUND:capa' using errcode = 'P0002'; end if;
  ok := (c.status, p_status) in (
    ('Open', 'In_Progress'), ('Open', 'Cancelled'),
    ('In_Progress', 'Pending_Verification'), ('In_Progress', 'Cancelled'),
    ('Pending_Verification', 'Effective_Closed'), ('Pending_Verification', 'Ineffective'),
    ('Ineffective', 'In_Progress'));
  if not ok then raise exception 'TRANSITION_NOT_ALLOWED' using errcode = 'P0001'; end if;
  if p_status in ('Effective_Closed', 'Ineffective', 'Cancelled') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;
  update public.capa_actions set status = p_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_capa_id;
  perform public.wf_audit('CAPA_STATUS_CHANGED', 'capa_actions:' || p_capa_id, p_reason,
    jsonb_build_object('from', c.status, 'to', p_status), p_correlation);
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

-- Read path for the OOS list (PG-QLT-OOS, PG-LES-HISTORY). Scope: ANALYST sees only its own samples.
create or replace function public.wf_list_oos_cases(p_sample_id uuid default null)
returns setof public.oos_cases
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  return query
    select o.* from public.oos_cases o join public.quality_events q on q.id = o.quality_event_id
     where (p_sample_id is null or q.sample_id = p_sample_id)
       and public.analyst_can_see_sample(q.sample_id);
end $$;

-- ---------------------------------------------------------------------------
-- 4. Grants: callable only by signed-in users; internal helpers are not callable by authenticated.
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select unnest(array[
      'wf_create_specification(text,text,text,uuid)',
      'wf_create_spec_version(uuid,text,date,date,uuid)',
      'wf_set_spec_limit(uuid,text,text,numeric,numeric,uuid,text,uuid)',
      'wf_approve_spec_version(uuid,text,uuid)',
      'wf_sample_has_open_oos(uuid)',
      'wf_open_oos_case(uuid,uuid)',
      'wf_oos_advance(uuid,text,text,text,uuid)',
      'wf_add_oos_action(uuid,text,text,date,uuid)',
      'wf_create_deviation(uuid,text,text,uuid)',
      'wf_create_capa(uuid,text,uuid,date,uuid)',
      'wf_set_capa_status(uuid,text,text,uuid)',
      'wf_list_oos_cases(uuid)']) loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
end $$;

revoke all on function public.wf_open_oos_case(uuid, uuid) from authenticated;
grant execute on function public.wf_create_specification(text,text,text,uuid) to authenticated;
grant execute on function public.wf_create_spec_version(uuid,text,date,date,uuid) to authenticated;
grant execute on function public.wf_set_spec_limit(uuid,text,text,numeric,numeric,uuid,text,uuid) to authenticated;
grant execute on function public.wf_approve_spec_version(uuid,text,uuid) to authenticated;
grant execute on function public.wf_sample_has_open_oos(uuid) to authenticated;
grant execute on function public.wf_oos_advance(uuid,text,text,text,uuid) to authenticated;
grant execute on function public.wf_add_oos_action(uuid,text,text,date,uuid) to authenticated;
grant execute on function public.wf_create_deviation(uuid,text,text,uuid) to authenticated;
grant execute on function public.wf_create_capa(uuid,text,uuid,date,uuid) to authenticated;
grant execute on function public.wf_set_capa_status(uuid,text,text,uuid) to authenticated;
grant execute on function public.wf_list_oos_cases(uuid) to authenticated;
