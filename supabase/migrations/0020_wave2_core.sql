-- Migration 0020: Wave 2 core (Station 2A). Owner decision: DEC-68.
-- 1. Closes GAP-W1-ANALYST-SAMPLES-SCOPE: an ANALYST reads a sample only if it is assigned to them
--    (test_assignments) or they took part in its custody (custody_events from/to). Dependent sample tables
--    follow the same rule, so unassigned samples do not leak through them.
-- 2. BR-15 (partial): manufacturers are not readable by ANALYST or AI_SERVICE. Product rows are visible to
--    an ANALYST only when they belong to an assigned sample. The API projection (Station 2B) must also
--    omit products.manufacturer_id for ANALYST.
-- 3. M05 / AT-03: wf_assign_test checks the method version (Effective, linked to the test), the specification
--    version (approved and in its window), and the analyst's competency and method authorization.
-- 4. M07 / AT-04: wf_start_test_run blocks a run on an instrument whose calibration has expired or failed.
-- 5. M13 / AT-05: unqualified analysts are blocked at assignment and at run start. Self-assessment and
--    self-authorization are refused.
-- Business refusals return {ok:false, code} and write an audit row (a raised exception would roll the audit
-- row back). Authorisation and validation failures still raise.

-- ---------------------------------------------------------------------------
-- 0. Schema additions
-- ---------------------------------------------------------------------------
alter table public.test_runs add column if not exists instrument_id uuid references public.instruments(id) on delete restrict;

-- ---------------------------------------------------------------------------
-- 1. ANALYST sample scope
-- ---------------------------------------------------------------------------
create or replace function public.analyst_can_see_sample(p_sample_id uuid)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id();
begin
  if uid is null then return false; end if;
  if not public.has_role('ANALYST') then return true; end if;
  return exists (select 1 from public.test_assignments ta where ta.sample_id = p_sample_id and ta.analyst_id = uid)
      or exists (select 1 from public.custody_events ce
                 where ce.sample_id = p_sample_id and (ce.from_user_id = uid or ce.to_user_id = uid));
end $$;

drop policy if exists samples_read_view on public.samples;
create policy samples_read_view on public.samples for select to authenticated
  using (public.has_perm('view') and public.analyst_can_see_sample(id));

drop policy if exists sample_containers_read_view on public.sample_containers;
create policy sample_containers_read_view on public.sample_containers for select to authenticated
  using (public.has_perm('view') and not public.has_role('AI_SERVICE') and public.analyst_can_see_sample(sample_id));

drop policy if exists sample_aliquots_read_view on public.sample_aliquots;
create policy sample_aliquots_read_view on public.sample_aliquots for select to authenticated
  using (public.has_perm('view') and not public.has_role('AI_SERVICE')
         and public.analyst_can_see_sample(parent_sample_id) and public.analyst_can_see_sample(child_sample_id));

drop policy if exists sample_movements_read_view on public.sample_movements;
create policy sample_movements_read_view on public.sample_movements for select to authenticated
  using (public.has_perm('view') and not public.has_role('AI_SERVICE') and public.analyst_can_see_sample(sample_id));

drop policy if exists sample_evidence_links_read on public.sample_evidence_links;
create policy sample_evidence_links_read on public.sample_evidence_links for select to authenticated
  using (public.has_perm('view') and public.analyst_can_see_sample(sample_id));

drop policy if exists certificates_read_view on public.certificates;
create policy certificates_read_view on public.certificates for select to authenticated
  using (public.has_perm('view') and public.analyst_can_see_sample(sample_id));

drop policy if exists quality_events_read_view on public.quality_events;
create policy quality_events_read_view on public.quality_events for select to authenticated
  using (public.has_perm('view') and public.analyst_can_see_sample(sample_id));

drop policy if exists custody_nonconformance_links_read on public.custody_nonconformance_links;
create policy custody_nonconformance_links_read on public.custody_nonconformance_links for select to authenticated
  using (public.has_perm('view') and public.analyst_can_see_sample(sample_id));

drop policy if exists test_assignments_read_view on public.test_assignments;
create policy test_assignments_read_view on public.test_assignments for select to authenticated
  using (public.has_perm('view') and not public.has_role('AI_SERVICE')
         and (not public.has_role('ANALYST') or analyst_id = public.current_app_user_id()));

drop policy if exists test_runs_read_view on public.test_runs;
create policy test_runs_read_view on public.test_runs for select to authenticated
  using (public.has_perm('view')
         and (not public.has_role('ANALYST') or exists (
               select 1 from public.test_assignments ta
               where ta.id = test_runs.assignment_id and ta.analyst_id = public.current_app_user_id())));

-- Documents linked to a sample follow the sample scope. Unlinked documents (SOPs, certificates) stay visible.
drop policy if exists documents_read_view on public.documents;
create policy documents_read_view on public.documents for select to authenticated
  using (public.has_perm('view') and (
           not public.has_role('ANALYST')
           or not exists (select 1 from public.sample_evidence_links l where l.document_id = documents.id)
           or exists (select 1 from public.sample_evidence_links l
                      where l.document_id = documents.id and public.analyst_can_see_sample(l.sample_id))));

-- ---------------------------------------------------------------------------
-- 2. BR-15 (partial): manufacturers and product visibility
-- ---------------------------------------------------------------------------
-- No direct SELECT grant on manufacturers: it is not on the approved T-DB-09 allow-list (DEC-67). Reads go
-- through wf_list_manufacturers() (below), which applies the same role rule. The policy stays as a second guard.
revoke select on public.manufacturers from authenticated;

drop policy if exists manufacturers_read_view on public.manufacturers;
create policy manufacturers_read_view on public.manufacturers for select to authenticated
  using (public.has_perm('view') and not public.has_role('ANALYST') and not public.has_role('AI_SERVICE'));

drop policy if exists products_read_view on public.products;
create policy products_read_view on public.products for select to authenticated
  using (public.has_perm('view') and (
           not public.has_role('ANALYST')
           or exists (select 1 from public.samples s
                      where s.product_id = products.id and public.analyst_can_see_sample(s.id))));

create or replace function public.wf_list_manufacturers()
returns setof public.manufacturers
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if public.has_role('ANALYST') or public.has_role('AI_SERVICE') or not public.has_perm('view') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  return query select m.* from public.manufacturers m order by m.name;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Shared gate helpers (read-only, return a refusal code or NULL when allowed)
-- ---------------------------------------------------------------------------
create or replace function public.w2_instrument_block_reason(p_instrument_id uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
declare ins public.instruments; c record;
begin
  select * into ins from public.instruments where id = p_instrument_id;
  if not found then return 'INSTRUMENT_NOT_FOUND'; end if;
  if ins.status in ('Retired', 'Out_Of_Service', 'Maintenance') then return 'INSTRUMENT_UNAVAILABLE'; end if;
  select i.due_at, i.outcome into c
    from public.instrument_calibrations i
    where i.instrument_id = p_instrument_id
    order by i.performed_at desc, i.created_at desc limit 1;
  if not found then return 'CALIBRATION_MISSING'; end if;
  if c.outcome is distinct from 'PASS' then return 'CALIBRATION_FAILED'; end if;
  if c.due_at <= now() or ins.status = 'Calibration_Expired' then return 'CALIBRATION_EXPIRED'; end if;
  return null;
end $$;

create or replace function public.w2_qualification_block_reason(
  p_user uuid, p_method_version uuid, p_test uuid, p_instrument uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
declare last_comp record;
begin
  if not exists (select 1 from public.users u where u.id = p_user and u.status = 'Active') then
    return 'USER_NOT_ACTIVE';
  end if;
  if not exists (select 1 from public.method_versions mv join public.test_methods tm on tm.id = mv.method_id
                 where mv.id = p_method_version and tm.test_id = p_test) then
    return 'METHOD_NOT_FOR_TEST';
  end if;
  if not exists (select 1 from public.method_versions mv
                 where mv.id = p_method_version and mv.approval_status = 'Effective'
                   and (mv.effective_from is null or mv.effective_from <= current_date)
                   and (mv.effective_to is null or mv.effective_to >= current_date)) then
    return 'METHOD_VERSION_NOT_EFFECTIVE';
  end if;
  select c.outcome, c.valid_until into last_comp
    from public.competency_assessments c where c.user_id = p_user
    order by c.assessed_at desc, c.created_at desc limit 1;
  if last_comp is null then return 'COMPETENCY_NOT_CURRENT'; end if;
  if last_comp.outcome <> 'COMPETENT' then return 'COMPETENCY_NOT_CURRENT'; end if;
  if last_comp.valid_until is not null and last_comp.valid_until < current_date then
    return 'COMPETENCY_NOT_CURRENT';
  end if;
  if not exists (select 1 from public.method_authorizations ma
                 where ma.user_id = p_user and ma.method_version_id = p_method_version and ma.status = 'Active'
                   and (ma.valid_from is null or ma.valid_from <= current_date)
                   and (ma.valid_to is null or ma.valid_to >= current_date)) then
    return 'METHOD_AUTH_MISSING';
  end if;
  if p_instrument is not null and not exists (
       select 1 from public.instrument_authorizations ia
       where ia.user_id = p_user and ia.instrument_id = p_instrument and ia.status = 'Active'
         and ia.valid_from <= current_date and (ia.valid_to is null or ia.valid_to >= current_date)) then
    return 'INSTRUMENT_AUTH_MISSING';
  end if;
  return null;
end $$;

create or replace function public.w2_spec_version_block_reason(p_spec_version uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.specification_versions sv
                 where sv.id = p_spec_version
                   and nullif(btrim(coalesce(sv.approved_by, '')), '') is not null
                   and (sv.effective_from is null or sv.effective_from <= current_date)
                   and (sv.effective_to is null or sv.effective_to >= current_date)) then
    return 'SPEC_VERSION_NOT_APPROVED';
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 4. M05 / AT-03: assign a test
-- ---------------------------------------------------------------------------
create or replace function public.wf_assign_test(
  p_sample_id uuid, p_expected_version integer, p_test_id uuid, p_method_version_id uuid,
  p_spec_version_id uuid, p_analyst_id uuid, p_instrument_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare s public.samples; code text; aid uuid; new_assignment uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('assign');
  perform public.wf_require_role(array['DEPT_MANAGER']);
  if not exists (select 1 from public.test_definitions t where t.id = p_test_id) then
    raise exception 'NOT_FOUND:test' using errcode = 'P0002';
  end if;
  if s.status not in ('Registered', 'Assigned') then code := 'SAMPLE_NOT_ASSIGNABLE';
  elsif exists (select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.test_id = p_test_id) then
    code := 'ALREADY_ASSIGNED';
  else
    code := public.w2_spec_version_block_reason(p_spec_version_id);
    if code is null then
      code := public.w2_qualification_block_reason(p_analyst_id, p_method_version_id, p_test_id, p_instrument_id);
    end if;
  end if;

  if code is not null then
    perform public.wf_audit('ASSIGNMENT_REFUSED', 'samples:' || s.id, code,
      jsonb_build_object('test_id', p_test_id, 'method_version_id', p_method_version_id,
                         'spec_version_id', p_spec_version_id, 'analyst_id', p_analyst_id), p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;

  aid := public.current_app_user_id();
  insert into public.test_assignments (sample_id, test_id, method_version_id, spec_version_id, analyst_id,
                                       instrument_id, created_by, updated_by)
  values (s.id, p_test_id, p_method_version_id, p_spec_version_id, p_analyst_id, p_instrument_id, aid, aid)
  returning id into new_assignment;
  update public.samples set status = 'Assigned' where id = s.id;
  perform public.wf_audit('TEST_ASSIGNED', 'samples:' || s.id, null,
    jsonb_build_object('assignment_id', new_assignment, 'test_id', p_test_id, 'method_version_id', p_method_version_id,
                       'spec_version_id', p_spec_version_id, 'analyst_id', p_analyst_id), p_correlation);
  return jsonb_build_object('ok', true, 'assignment_id', new_assignment, 'sample_id', s.id, 'status', 'Assigned',
                            'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 5. M10 / AT-04 + AT-05: start a test run (gate on calibration and qualification)
-- ---------------------------------------------------------------------------
create or replace function public.wf_start_test_run(
  p_assignment_id uuid, p_instrument_id uuid default null, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare ta public.test_assignments; sample_status text; uid uuid := public.current_app_user_id(); code text; rid uuid; n integer;
begin
  perform public.wf_require('execute');
  select * into ta from public.test_assignments where id = p_assignment_id;
  if not found then raise exception 'NOT_FOUND:assignment' using errcode = 'P0002'; end if;
  select status into sample_status from public.samples where id = ta.sample_id;

  if ta.analyst_id is distinct from uid then code := 'NOT_ASSIGNED_TO_CALLER';
  elsif sample_status is distinct from 'Assigned' then code := 'SAMPLE_NOT_ASSIGNED_STATE';
  else
    code := public.w2_qualification_block_reason(uid, ta.method_version_id, ta.test_id, p_instrument_id);
    if code is null and p_instrument_id is not null then
      code := public.w2_instrument_block_reason(p_instrument_id);
    end if;
  end if;

  if code is not null then
    perform public.wf_audit('RUN_START_REFUSED', 'test_assignments:' || ta.id, code,
      jsonb_build_object('instrument_id', p_instrument_id, 'sample_id', ta.sample_id), p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;

  select coalesce(max(run_no), 0) + 1 into n from public.test_runs where assignment_id = ta.id;
  insert into public.test_runs (assignment_id, start, status, run_no, instrument_id, created_by, updated_by)
  values (ta.id, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'Running', n,
          p_instrument_id, uid, uid)
  returning id into rid;
  perform public.wf_audit('RUN_STARTED', 'test_runs:' || rid, null,
    jsonb_build_object('assignment_id', ta.id, 'instrument_id', p_instrument_id, 'run_no', n), p_correlation);
  return jsonb_build_object('ok', true, 'run_id', rid, 'run_no', n, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 6. M07: instruments, calibration, evidence by entity kind
-- ---------------------------------------------------------------------------
create or replace function public.wf_register_evidence(
  p_kind text, p_title text, p_storage_key text, p_content_hash text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare role_needed text; did uuid; uid uuid := public.current_app_user_id();
begin
  role_needed := case p_kind
    when 'CALIBRATION_CERT' then 'INSTRUMENT_OFFICER'
    when 'TRAINING_RECORD' then 'TRAINING_COORDINATOR'
    when 'SOP' then 'QA_OFFICER'
    else null end;
  if role_needed is null then raise exception 'UNKNOWN_EVIDENCE_KIND' using errcode = '22023'; end if;
  perform public.wf_require_role(array[role_needed]);
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_HASH' using errcode = '22023';
  end if;
  if p_storage_key is null or p_storage_key not like ('evidence/' || lower(p_kind) || '/%') then
    raise exception 'KEY_OUTSIDE_KIND' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'sbdma-files' and o.name = p_storage_key) then
    raise exception 'OBJECT_NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
  values (p_kind, p_title, 'v1', 'Effective', p_storage_key, p_content_hash, uid, uid)
  returning id into did;
  perform public.wf_audit('EVIDENCE_REGISTERED', 'documents:' || did, p_title,
    jsonb_build_object('kind', p_kind, 'content_hash', p_content_hash), p_correlation);
  return did;
end $$;

create or replace function public.wf_create_instrument(
  p_asset_code text, p_model text, p_serial_no text, p_department_id uuid, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare iid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER']);
  if nullif(btrim(coalesce(p_asset_code, '')), '') is null then raise exception 'ASSET_CODE_REQUIRED' using errcode = '22023'; end if;
  insert into public.instruments (asset_code, model, serial_no, department_id, status, created_by, updated_by)
  values (p_asset_code, p_model, p_serial_no, p_department_id, 'Calibration_Expired', uid, uid)
  returning id into iid;
  perform public.wf_audit('INSTRUMENT_CREATED', 'instruments:' || iid, null,
    jsonb_build_object('asset_code', p_asset_code), p_correlation);
  return iid;
end $$;

create or replace function public.wf_record_calibration(
  p_instrument_id uuid, p_performed_at timestamptz, p_due_at timestamptz, p_outcome text,
  p_certificate_document_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare ins public.instruments; cid uuid; uid uuid := public.current_app_user_id(); new_status text;
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER']);
  select * into ins from public.instruments where id = p_instrument_id for update;
  if not found then raise exception 'NOT_FOUND:instrument' using errcode = 'P0002'; end if;
  if p_outcome not in ('PASS', 'FAIL') then raise exception 'INVALID_OUTCOME' using errcode = '22023'; end if;
  if p_due_at is null or p_performed_at is null or p_due_at <= p_performed_at then
    raise exception 'DUE_BEFORE_PERFORMED' using errcode = '22023';
  end if;
  if not exists (select 1 from public.documents d where d.id = p_certificate_document_id and d.type = 'CALIBRATION_CERT') then
    raise exception 'CERTIFICATE_REQUIRED' using errcode = '22023';
  end if;
  insert into public.instrument_calibrations (instrument_id, performed_at, due_at, outcome, certificate_file_id,
                                              created_by, updated_by)
  values (p_instrument_id, p_performed_at, p_due_at, p_outcome, p_certificate_document_id, uid, uid)
  returning id into cid;
  new_status := case
    when ins.status = 'Retired' then 'Retired'
    when p_outcome = 'FAIL' then 'Out_Of_Service'
    when p_due_at > now() then 'Active'
    else 'Calibration_Expired' end;
  update public.instruments set status = new_status where id = p_instrument_id;
  perform public.wf_audit('CALIBRATION_RECORDED', 'instruments:' || p_instrument_id, null,
    jsonb_build_object('calibration_id', cid, 'outcome', p_outcome, 'due_at', p_due_at, 'status', new_status), p_correlation);
  return jsonb_build_object('ok', true, 'calibration_id', cid, 'instrument_status', new_status,
                            'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 7. M13 / AT-05: competency and authorizations
-- ---------------------------------------------------------------------------
create or replace function public.wf_record_competency(
  p_user_id uuid, p_assessment_type text, p_outcome text, p_valid_until date,
  p_training_record_id uuid default null, p_evidence_document_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); cid uuid;
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'DEPT_MANAGER', 'QA_OFFICER']);
  if p_user_id = uid then
    perform public.wf_audit('COMPETENCY_REFUSED', 'users:' || p_user_id, 'SELF_ASSESSMENT',
      jsonb_build_object('assessment_type', p_assessment_type), p_correlation);
    return jsonb_build_object('ok', false, 'code', 'SELF_ASSESSMENT', 'correlation_id', p_correlation);
  end if;
  insert into public.competency_assessments (user_id, assessment_type, assessor_user_id, assessed_at, outcome,
                                             valid_until, training_record_id, evidence_document_id,
                                             created_by, updated_by)
  values (p_user_id, p_assessment_type, uid, now(), p_outcome, p_valid_until, p_training_record_id,
          p_evidence_document_id, uid, uid)
  returning id into cid;
  perform public.wf_audit('COMPETENCY_RECORDED', 'users:' || p_user_id, null,
    jsonb_build_object('assessment_id', cid, 'outcome', p_outcome), p_correlation);
  return jsonb_build_object('ok', true, 'assessment_id', cid, 'correlation_id', p_correlation);
end $$;

create or replace function public.wf_request_method_auth(
  p_user_id uuid, p_method_version_id uuid, p_valid_from date, p_valid_to date,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); aid uuid;
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR']);
  if p_user_id = uid then
    perform public.wf_audit('AUTH_REFUSED', 'users:' || p_user_id, 'SELF_AUTHORIZATION', null, p_correlation);
    return jsonb_build_object('ok', false, 'code', 'SELF_AUTHORIZATION', 'correlation_id', p_correlation);
  end if;
  insert into public.method_authorizations (user_id, method_version_id, valid_from, valid_to, status, created_by, updated_by)
  values (p_user_id, p_method_version_id, p_valid_from, p_valid_to, 'Pending', uid, uid)
  returning id into aid;
  perform public.wf_audit('METHOD_AUTH_REQUESTED', 'method_authorizations:' || aid, null,
    jsonb_build_object('user_id', p_user_id, 'method_version_id', p_method_version_id), p_correlation);
  return jsonb_build_object('ok', true, 'authorization_id', aid, 'status', 'Pending', 'correlation_id', p_correlation);
end $$;

create or replace function public.wf_decide_method_auth(
  p_authorization_id uuid, p_decision text, p_reason text default null, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare ma public.method_authorizations; uid uuid := public.current_app_user_id(); approver text; new_status text;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if p_decision not in ('APPROVE', 'REJECT') then raise exception 'INVALID_DECISION' using errcode = '22023'; end if;
  select * into ma from public.method_authorizations where id = p_authorization_id for update;
  if not found then raise exception 'NOT_FOUND:authorization' using errcode = 'P0002'; end if;
  if ma.status is distinct from 'Pending' then
    return jsonb_build_object('ok', false, 'code', 'NOT_PENDING', 'correlation_id', p_correlation);
  end if;
  if uid = ma.user_id or uid = ma.created_by then
    perform public.wf_audit('AUTH_REFUSED', 'method_authorizations:' || ma.id, 'FOUR_EYES', null, p_correlation);
    return jsonb_build_object('ok', false, 'code', 'FOUR_EYES', 'correlation_id', p_correlation);
  end if;
  select username into approver from public.users where id = uid;
  new_status := case when p_decision = 'APPROVE' then 'Active' else 'Revoked' end;
  update public.method_authorizations set status = new_status, granted_by = approver where id = ma.id;
  perform public.wf_audit('METHOD_AUTH_DECIDED', 'method_authorizations:' || ma.id, p_reason,
    jsonb_build_object('decision', p_decision, 'status', new_status), p_correlation);
  return jsonb_build_object('ok', true, 'status', new_status, 'correlation_id', p_correlation);
end $$;

create or replace function public.wf_grant_instrument_auth(
  p_user_id uuid, p_instrument_id uuid, p_valid_from date, p_valid_to date,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); aid uuid;
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER']);
  if p_user_id = uid then
    perform public.wf_audit('AUTH_REFUSED', 'users:' || p_user_id, 'SELF_AUTHORIZATION', null, p_correlation);
    return jsonb_build_object('ok', false, 'code', 'SELF_AUTHORIZATION', 'correlation_id', p_correlation);
  end if;
  insert into public.instrument_authorizations (user_id, instrument_id, valid_from, valid_to, status,
                                                granted_by_user_id, created_by, updated_by)
  values (p_user_id, p_instrument_id, p_valid_from, p_valid_to, 'Active', uid, uid, uid)
  returning id into aid;
  perform public.wf_audit('INSTRUMENT_AUTH_GRANTED', 'instrument_authorizations:' || aid, null,
    jsonb_build_object('user_id', p_user_id, 'instrument_id', p_instrument_id), p_correlation);
  return jsonb_build_object('ok', true, 'authorization_id', aid, 'status', 'Active', 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 8. M03: manufacturers, products, pharmaceutical forms
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_manufacturer(
  p_name text, p_country_code text, p_address text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare mid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER']);
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  insert into public.manufacturers (name, country_code, address, created_by, updated_by)
  values (p_name, p_country_code, p_address, uid, uid) returning id into mid;
  perform public.wf_audit('MANUFACTURER_CREATED', 'manufacturers:' || mid, null, jsonb_build_object('name', p_name), p_correlation);
  return mid;
end $$;

create or replace function public.wf_create_product(
  p_code text, p_name text, p_dosage_form text, p_strength text, p_manufacturer_id uuid,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare pid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null or nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'CODE_AND_NAME_REQUIRED' using errcode = '22023';
  end if;
  if p_dosage_form is not null and not exists (select 1 from public.dosage_forms f where f.code = p_dosage_form and f.is_active) then
    raise exception 'UNKNOWN_DOSAGE_FORM' using errcode = '22023';
  end if;
  if p_manufacturer_id is not null and not exists (select 1 from public.manufacturers m where m.id = p_manufacturer_id) then
    raise exception 'NOT_FOUND:manufacturer' using errcode = 'P0002';
  end if;
  insert into public.products (code, name, dosage_form, strength, manufacturer_id, created_by, updated_by)
  values (p_code, p_name, p_dosage_form, p_strength, p_manufacturer_id, uid, uid) returning id into pid;
  perform public.wf_audit('PRODUCT_CREATED', 'products:' || pid, null, jsonb_build_object('code', p_code), p_correlation);
  return pid;
end $$;

create or replace function public.wf_create_dosage_form(
  p_code text, p_name_ar text, p_name_en text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare fid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  insert into public.dosage_forms (code, name_ar, name_en, is_active, created_by, updated_by)
  values (p_code, p_name_ar, p_name_en, true, uid, uid) returning id into fid;
  perform public.wf_audit('DOSAGE_FORM_CREATED', 'dosage_forms:' || fid, null, jsonb_build_object('code', p_code), p_correlation);
  return fid;
end $$;

-- ---------------------------------------------------------------------------
-- 9. Grants: only the signed-in role may execute the new write paths
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select unnest(array[
      'analyst_can_see_sample(uuid)',
      'w2_instrument_block_reason(uuid)',
      'w2_qualification_block_reason(uuid,uuid,uuid,uuid)',
      'w2_spec_version_block_reason(uuid)',
      'wf_assign_test(uuid,integer,uuid,uuid,uuid,uuid,uuid,uuid)',
      'wf_start_test_run(uuid,uuid,uuid)',
      'wf_register_evidence(text,text,text,text,uuid)',
      'wf_create_instrument(text,text,text,uuid,uuid)',
      'wf_record_calibration(uuid,timestamptz,timestamptz,text,uuid,uuid)',
      'wf_record_competency(uuid,text,text,date,uuid,uuid,uuid)',
      'wf_request_method_auth(uuid,uuid,date,date,uuid)',
      'wf_decide_method_auth(uuid,text,text,uuid)',
      'wf_grant_instrument_auth(uuid,uuid,date,date,uuid)',
      'wf_create_manufacturer(text,text,text,uuid)',
      'wf_create_product(text,text,text,text,uuid,uuid)',
      'wf_create_dosage_form(text,text,text,uuid)',
      'wf_list_manufacturers()']) loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
end $$;

grant execute on function public.analyst_can_see_sample(uuid) to authenticated;
grant execute on function public.wf_assign_test(uuid,integer,uuid,uuid,uuid,uuid,uuid,uuid) to authenticated;
grant execute on function public.wf_start_test_run(uuid,uuid,uuid) to authenticated;
grant execute on function public.wf_register_evidence(text,text,text,text,uuid) to authenticated;
grant execute on function public.wf_create_instrument(text,text,text,uuid,uuid) to authenticated;
grant execute on function public.wf_record_calibration(uuid,timestamptz,timestamptz,text,uuid,uuid) to authenticated;
grant execute on function public.wf_record_competency(uuid,text,text,date,uuid,uuid,uuid) to authenticated;
grant execute on function public.wf_request_method_auth(uuid,uuid,date,date,uuid) to authenticated;
grant execute on function public.wf_decide_method_auth(uuid,text,text,uuid) to authenticated;
grant execute on function public.wf_grant_instrument_auth(uuid,uuid,date,date,uuid) to authenticated;
grant execute on function public.wf_create_manufacturer(text,text,text,uuid) to authenticated;
grant execute on function public.wf_create_product(text,text,text,text,uuid,uuid) to authenticated;
grant execute on function public.wf_create_dosage_form(text,text,text,uuid) to authenticated;
grant execute on function public.wf_list_manufacturers() to authenticated;
