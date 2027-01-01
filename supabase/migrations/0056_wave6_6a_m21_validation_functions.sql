-- Migration 0056 (Wave 6, Station 6A, batch 2: M21 validation and compliance, GAMP 5). DEC-104.
-- Cumulative. 0001-0055 are not modified. Zero new tables. Zero direct table grants (DEC-67).
-- EXECUTE to authenticated only; no EXECUTE for anon or PUBLIC (self-checked at the end).
-- Covers screens PG-VAL-PROJECT, URS, FS, DS, RISK, TRACE, PROTOCOLS, IQ, OQ, PQ, EVIDENCE, CHANGE, SUMMARY (13).
-- Writes are role-gated with wf_require_role (FORBIDDEN_ROLE, 42501). Invalid input raises 22023.
-- Self-approval is refused (SELF_APPROVAL_FORBIDDEN, 42501): in the functions for documents and risks,
-- and by the 0049 triggers on validation_tests and change_controls.
-- Assumptions recorded in DEC-104: see the report section 3.

-- 1. Wrong link found by the FK audit (DEC-104). Both tables are empty (0 rows), so no data is affected.
--    test_id pointed at test_definitions (the older catalogue). The M21 trace matrix and deviations link to validation_tests.
do $$
declare v_rows bigint;
begin
  select (select count(*) from public.validation_trace_links) + (select count(*) from public.validation_deviations) into v_rows;
  if v_rows <> 0 then
    raise exception 'FK_REPOINT_REFUSED: validation_trace_links/validation_deviations are not empty (%)', v_rows using errcode = '55000';
  end if;
end $$;

alter table public.validation_trace_links drop constraint validation_trace_links_test_id_fkey;
alter table public.validation_trace_links add constraint validation_trace_links_test_id_fkey
  foreign key (test_id) references public.validation_tests(id) on delete restrict;

alter table public.validation_deviations drop constraint validation_deviations_test_id_fkey;
alter table public.validation_deviations add constraint validation_deviations_test_id_fkey
  foreign key (test_id) references public.validation_tests(id) on delete restrict;

-- 2. Audit (DEC-14) and no-delete (DEC-09) triggers on the M21 tables that the functions write.
--    validation_risk_assessments already has trg_audit_row_change, so only its no-delete guard is added there.
do $$
declare t text;
begin
  foreach t in array array['validation_projects','validation_documents','validation_requirements','validation_risk_assessments',
                           'validation_trace_links','validation_tests','validation_evidence','validation_deviations','change_controls'] loop
    if t <> 'validation_risk_assessments' then
      execute format('drop trigger if exists trg_w6_audit on public.%I', t);
      execute format('create trigger trg_w6_audit after insert or update on public.%I for each row execute function public.audit_row_change()', t);
    end if;
    execute format('drop trigger if exists trg_w6_no_delete on public.%I', t);
    execute format('create trigger trg_w6_no_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', t);
  end loop;
end $$;

-- 3. Helpers ----------------------------------------------------------------
create or replace function public.w6_val_actor_id()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.current_app_user_id();
begin
  if v is null then raise exception 'NO_APP_USER' using errcode = '42501'; end if;
  return v;
end $$;

create or replace function public.w6_val_actor_name()
returns text language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  select u.username into v from public.users u where u.id = public.w6_val_actor_id();
  return v;
end $$;

-- 4. PG-VAL-PROJECT ----------------------------------------------------------
create or replace function public.wf6_val_project_save(p_id uuid, p_system_name text, p_scope text, p_environment text, p_owner_id uuid, p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id();
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if nullif(btrim(coalesce(p_system_name, '')), '') is null then raise exception 'SYSTEM_NAME_REQUIRED' using errcode = '22023'; end if;
  if p_status is not null and p_status not in ('Planned','In_Progress','Pending_VSR','Validated','Archived','Cancelled') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.validation_projects (system_name, scope, environment, owner_id, status, created_by, updated_by)
    values (p_system_name, p_scope, p_environment, p_owner_id, coalesce(p_status, 'Planned'), v_actor, v_actor)
    returning id into v_id;
  else
    update public.validation_projects set system_name = p_system_name, scope = p_scope, environment = p_environment,
           owner_id = p_owner_id, status = coalesce(p_status, status), updated_by = v_actor
     where id = p_id returning id into v_id;
    if v_id is null then raise exception 'PROJECT_NOT_FOUND' using errcode = '22023'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.wf6_val_project_list()
returns setof public.validation_projects language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','LAB_DIRECTOR','AUTH_APPROVER','AUDITOR']);
  return query select p.* from public.validation_projects p order by p.created_at, p.id;
end $$;

-- 5. PG-VAL-URS / FS / DS / PROTOCOLS / RISK / SUMMARY documents ---------------
create or replace function public.wf6_val_document_save(p_id uuid, p_project_id uuid, p_doc_type text, p_version_label text, p_status text, p_document_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_roles text[]; v_actor uuid := public.w6_val_actor_id(); v_approved timestamptz;
begin
  case p_doc_type
    when 'URS' then v_roles := array['QA_OFFICER','DEPT_MANAGER','LAB_DIRECTOR'];
    when 'FS' then v_roles := array['QA_OFFICER','SUPER_ADMIN'];
    when 'DS' then v_roles := array['SUPER_ADMIN','QA_OFFICER'];
    when 'PROTOCOL', 'IQ', 'OQ', 'PQ' then v_roles := array['QA_OFFICER','SUPER_ADMIN'];
    when 'RISK' then v_roles := array['QA_OFFICER','DEPT_MANAGER','SUPER_ADMIN'];
    when 'VSR' then v_roles := array['QA_OFFICER'];
    else raise exception 'INVALID_DOC_TYPE' using errcode = '22023';
  end case;
  perform public.wf_require_role(v_roles);
  if p_id is null then
    insert into public.validation_documents (project_id, doc_type, version_label, status, document_id, created_by, updated_by)
    values (p_project_id, p_doc_type, p_version_label, coalesce(p_status, 'Draft'), p_document_id, v_actor, v_actor)
    returning id into v_id;
  else
    select d.approved_at into v_approved from public.validation_documents d where d.id = p_id;
    if not found then raise exception 'DOCUMENT_NOT_FOUND' using errcode = '22023'; end if;
    if v_approved is not null then raise exception 'DOCUMENT_APPROVED_IMMUTABLE' using errcode = '55000'; end if;
    update public.validation_documents set project_id = p_project_id, doc_type = p_doc_type, version_label = p_version_label,
           status = coalesce(p_status, status), document_id = p_document_id, updated_by = v_actor
     where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

create or replace function public.wf6_val_document_list(p_doc_type text default null)
returns setof public.validation_documents language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','DEPT_MANAGER','LAB_DIRECTOR','AUDITOR','AUTH_APPROVER']);
  return query select d.* from public.validation_documents d
    where p_doc_type is null or d.doc_type = p_doc_type order by d.created_at, d.id;
end $$;

-- Approval: QA_OFFICER approves documents; the final VSR is approved by AUTH_APPROVER or LAB_DIRECTOR (PG-VAL-SUMMARY).
-- The creator can never approve their own document.
create or replace function public.wf6_val_document_approve(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.validation_documents; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  select * into v from public.validation_documents d where d.id = p_id;
  if not found then raise exception 'DOCUMENT_NOT_FOUND' using errcode = '22023'; end if;
  if v.doc_type = 'VSR' then perform public.wf_require_role(array['AUTH_APPROVER','LAB_DIRECTOR']);
  else perform public.wf_require_role(array['QA_OFFICER']); end if;
  if v.approved_at is not null then raise exception 'ALREADY_APPROVED' using errcode = '55000'; end if;
  if v.created_by = v_actor then raise exception 'SELF_APPROVAL_FORBIDDEN: creator cannot approve own document' using errcode = '42501'; end if;
  update public.validation_documents set status = 'Approved', approved_by = v_name, approved_by_user_id = v_actor,
         approved_at = now(), updated_by = v_actor
   where id = p_id;
  return p_id;
end $$;

-- 6. PG-VAL-URS / FS / DS requirements ---------------------------------------
create or replace function public.wf6_val_requirement_save(p_id uuid, p_doc_id uuid, p_requirement_text text, p_risk_level text, p_source_ref text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_approved timestamptz;
begin
  perform public.wf_require_role(array['QA_OFFICER','DEPT_MANAGER','LAB_DIRECTOR','SUPER_ADMIN']);
  if nullif(btrim(coalesce(p_requirement_text, '')), '') is null then raise exception 'REQUIREMENT_TEXT_REQUIRED' using errcode = '22023'; end if;
  if p_risk_level is not null and p_risk_level not in ('LOW','MEDIUM','HIGH') then raise exception 'INVALID_RISK_LEVEL' using errcode = '22023'; end if;
  select d.approved_at into v_approved from public.validation_documents d where d.id = p_doc_id;
  if not found then raise exception 'DOCUMENT_NOT_FOUND' using errcode = '22023'; end if;
  if v_approved is not null then raise exception 'DOCUMENT_APPROVED_IMMUTABLE' using errcode = '55000'; end if;
  if p_id is null then
    insert into public.validation_requirements (validation_doc_id, requirement_text, risk_level, source_ref, created_by, updated_by)
    values (p_doc_id, p_requirement_text, p_risk_level, p_source_ref, v_actor, v_actor) returning id into v_id;
  else
    update public.validation_requirements set validation_doc_id = p_doc_id, requirement_text = p_requirement_text,
           risk_level = p_risk_level, source_ref = p_source_ref, updated_by = v_actor
     where id = p_id returning id into v_id;
    if v_id is null then raise exception 'REQUIREMENT_NOT_FOUND' using errcode = '22023'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.wf6_val_requirement_list(p_doc_id uuid default null)
returns setof public.validation_requirements language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','DEPT_MANAGER','LAB_DIRECTOR','AUDITOR','AUTH_APPROVER']);
  return query select r.* from public.validation_requirements r
    where p_doc_id is null or r.validation_doc_id = p_doc_id order by r.created_at, r.id;
end $$;

-- 7. PG-VAL-RISK (GAMP 5 FMEA: severity x probability x detectability) ---------
create or replace function public.wf6_val_risk_save(p_id uuid, p_requirement_id uuid, p_hazard text, p_severity integer, p_probability integer,
  p_detectability integer, p_initial_class text, p_mitigation text, p_required_test_level text, p_residual_class text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_approved timestamptz;
begin
  perform public.wf_require_role(array['QA_OFFICER','DEPT_MANAGER','SUPER_ADMIN']);
  if p_severity not between 1 and 5 or p_probability not between 1 and 5 or p_detectability not between 1 and 5 then
    raise exception 'RISK_SCORE_OUT_OF_RANGE' using errcode = '22023';
  end if;
  if p_initial_class not in ('LOW','MEDIUM','HIGH') or (p_residual_class is not null and p_residual_class not in ('LOW','MEDIUM','HIGH')) then
    raise exception 'INVALID_RISK_CLASS' using errcode = '22023';
  end if;
  if p_required_test_level not in ('IQ','OQ','PQ','IQ_OQ','OQ_PQ','IQ_OQ_PQ') then raise exception 'INVALID_TEST_LEVEL' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_hazard, '')), '') is null or nullif(btrim(coalesce(p_mitigation, '')), '') is null then
    raise exception 'HAZARD_AND_MITIGATION_REQUIRED' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.validation_risk_assessments (validation_requirement_id, hazard_description, severity, probability, detectability,
      initial_risk_class, mitigation_control, required_test_level, residual_risk_class, assessed_by_user_id, created_by, updated_by)
    values (p_requirement_id, p_hazard, p_severity, p_probability, p_detectability, p_initial_class, p_mitigation,
      p_required_test_level, p_residual_class, v_actor, v_actor, v_actor)
    returning id into v_id;
  else
    select k.approved_at into v_approved from public.validation_risk_assessments k where k.id = p_id;
    if not found then raise exception 'RISK_NOT_FOUND' using errcode = '22023'; end if;
    if v_approved is not null then raise exception 'RISK_APPROVED_IMMUTABLE' using errcode = '55000'; end if;
    update public.validation_risk_assessments set validation_requirement_id = p_requirement_id, hazard_description = p_hazard,
           severity = p_severity, probability = p_probability, detectability = p_detectability, initial_risk_class = p_initial_class,
           mitigation_control = p_mitigation, required_test_level = p_required_test_level, residual_risk_class = p_residual_class,
           updated_by = v_actor
     where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

-- Approval by QA_OFFICER. The assessor cannot approve their own risk assessment.
create or replace function public.wf6_val_risk_approve(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.validation_risk_assessments; v_actor uuid := public.w6_val_actor_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into v from public.validation_risk_assessments k where k.id = p_id;
  if not found then raise exception 'RISK_NOT_FOUND' using errcode = '22023'; end if;
  if v.approved_at is not null then raise exception 'ALREADY_APPROVED' using errcode = '55000'; end if;
  if v.assessed_by_user_id = v_actor then raise exception 'SELF_APPROVAL_FORBIDDEN: assessor cannot approve own risk assessment' using errcode = '42501'; end if;
  update public.validation_risk_assessments set approved_by_user_id = v_actor, approved_at = now(), updated_by = v_actor where id = p_id;
  return p_id;
end $$;

create or replace function public.wf6_val_risk_list()
returns setof public.validation_risk_assessments language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','DEPT_MANAGER','SUPER_ADMIN','LAB_DIRECTOR','AUDITOR']);
  return query select k.* from public.validation_risk_assessments k order by k.created_at, k.id;
end $$;

-- 8. PG-VAL-TRACE ----------------------------------------------------------------
create or replace function public.wf6_val_trace_link_add(p_requirement_id uuid, p_design_ref text, p_test_id uuid, p_evidence_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id();
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if p_requirement_id is null then raise exception 'REQUIREMENT_REQUIRED' using errcode = '22023'; end if;
  insert into public.validation_trace_links (requirement_id, design_ref, test_id, evidence_id, created_by, updated_by)
  values (p_requirement_id, p_design_ref, p_test_id, p_evidence_id, v_actor, v_actor) returning id into v_id;
  return v_id;
end $$;

-- The matrix: requirement -> risk class -> design reference -> test -> test status -> evidence -> open deviations.
create or replace function public.wf6_val_trace_matrix()
returns table (req_id uuid, req_text text, risk_class text, design_ref text, test_uuid uuid, test_case text, test_status text,
               evidence_uuid uuid, open_deviations integer)
language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','DEPT_MANAGER','LAB_DIRECTOR','AUDITOR']);
  return query
    select r.id, r.requirement_text, k.initial_risk_class, l.design_ref, t.id, t.test_case_id, t.status, e.id,
           (select count(*)::integer from public.validation_deviations d where d.test_id = t.id and d.disposition is null)
      from public.validation_requirements r
      left join public.validation_risk_assessments k on k.validation_requirement_id = r.id
      left join public.validation_trace_links l on l.requirement_id = r.id
      left join public.validation_tests t on t.id = l.test_id
      left join public.validation_evidence e on e.id = l.evidence_id
     order by r.created_at, r.id;
end $$;

-- 9. PG-VAL-PROTOCOLS / IQ / OQ / PQ -----------------------------------------------
-- Phase is stored as the prefix of protocol_id ("IQ:<ref>", "OQ:<ref>", "PQ:<ref>"). No new column (DEC-104).
create or replace function public.wf6_val_test_save(p_id uuid, p_phase text, p_protocol_ref text, p_test_case_id text,
  p_expected text, p_actual text, p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name(); v_approved timestamptz;
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','ANALYST','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER']);
  if p_phase not in ('IQ','OQ','PQ') then raise exception 'INVALID_PHASE' using errcode = '22023'; end if;
  if p_status not in ('Planned','Pass','Fail') then raise exception 'INVALID_TEST_STATUS' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_test_case_id, '')), '') is null then raise exception 'TEST_CASE_REQUIRED' using errcode = '22023'; end if;
  if p_id is null then
    insert into public.validation_tests (protocol_id, test_case_id, expected_result, actual_result, status, executed_by, executed_at, created_by, updated_by)
    values (p_phase || ':' || coalesce(p_protocol_ref, ''), p_test_case_id, p_expected, p_actual, p_status,
            case when p_status = 'Planned' then null else v_name end,
            case when p_status = 'Planned' then null else now() end, v_actor, v_actor)
    returning id into v_id;
  else
    select t.approved_at into v_approved from public.validation_tests t where t.id = p_id;
    if not found then raise exception 'TEST_NOT_FOUND' using errcode = '22023'; end if;
    if v_approved is not null then raise exception 'TEST_APPROVED_IMMUTABLE' using errcode = '55000'; end if;
    update public.validation_tests set protocol_id = p_phase || ':' || coalesce(p_protocol_ref, ''), test_case_id = p_test_case_id,
           expected_result = p_expected, actual_result = p_actual, status = p_status,
           executed_by = case when p_status = 'Planned' then null else v_name end,
           executed_at = case when p_status = 'Planned' then null else now() end, updated_by = v_actor
     where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

-- Approval by QA_OFFICER or AUTH_APPROVER. The executor cannot approve their own execution (trigger 0049, SELF_APPROVAL_FORBIDDEN).
create or replace function public.wf6_val_test_approve(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.validation_tests; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER']);
  select * into v from public.validation_tests t where t.id = p_id;
  if not found then raise exception 'TEST_NOT_FOUND' using errcode = '22023'; end if;
  if v.status not in ('Pass','Fail') then raise exception 'TEST_NOT_EXECUTED' using errcode = '55000'; end if;
  if v.approved_at is not null then raise exception 'ALREADY_APPROVED' using errcode = '55000'; end if;
  update public.validation_tests set approved_by = v_name, approved_at = now(), updated_by = v_actor where id = p_id;
  return p_id;
end $$;

create or replace function public.wf6_val_test_list(p_phase text default null)
returns setof public.validation_tests language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','ANALYST','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER','LAB_DIRECTOR','AUDITOR']);
  return query select t.* from public.validation_tests t
    where p_phase is null or t.protocol_id like p_phase || ':%' order by t.created_at, t.id;
end $$;

-- 10. PG-VAL-EVIDENCE (append only; SHA-256 checksum) -----------------------------
create or replace function public.wf6_val_evidence_register(p_test_id uuid, p_file_id uuid, p_checksum text, p_captured_at timestamptz default now())
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','ANALYST','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER']);
  if p_checksum is null or p_checksum !~ '^[0-9a-f]{64}$' then raise exception 'CHECKSUM_NOT_SHA256' using errcode = '22023'; end if;
  insert into public.validation_evidence (validation_test_id, file_id, checksum, captured_at, captured_by, created_by, updated_by)
  values (p_test_id, p_file_id, p_checksum, coalesce(p_captured_at, now()), v_name, v_actor, v_actor) returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_val_evidence_list(p_test_id uuid default null)
returns setof public.validation_evidence language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','ANALYST','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER','LAB_DIRECTOR','AUDITOR']);
  return query select e.* from public.validation_evidence e
    where p_test_id is null or e.validation_test_id = p_test_id order by e.created_at, e.id;
end $$;

-- 11. Deviations ----------------------------------------------------------------
create or replace function public.wf6_val_deviation_record(p_project_id uuid, p_test_id uuid, p_description text, p_severity text, p_capa_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id();
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','ANALYST','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER']);
  if nullif(btrim(coalesce(p_description, '')), '') is null then raise exception 'DESCRIPTION_REQUIRED' using errcode = '22023'; end if;
  if p_severity not in ('Minor','Major','Critical') then raise exception 'INVALID_SEVERITY' using errcode = '22023'; end if;
  insert into public.validation_deviations (project_id, test_id, description, severity, capa_id, created_by, updated_by)
  values (p_project_id, p_test_id, p_description, p_severity, p_capa_id, v_actor, v_actor) returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_val_deviation_disposition(p_id uuid, p_disposition text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if nullif(btrim(coalesce(p_disposition, '')), '') is null then raise exception 'DISPOSITION_REQUIRED' using errcode = '22023'; end if;
  update public.validation_deviations set disposition = p_disposition, updated_by = v_actor where id = p_id returning id into v_id;
  if v_id is null then raise exception 'DEVIATION_NOT_FOUND' using errcode = '22023'; end if;
  return v_id;
end $$;

create or replace function public.wf6_val_deviation_list()
returns setof public.validation_deviations language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','DEPT_MANAGER','LAB_DIRECTOR','AUDITOR']);
  return query select d.* from public.validation_deviations d order by d.created_at, d.id;
end $$;

-- 12. PG-VAL-CHANGE -------------------------------------------------------------
create or replace function public.wf6_val_change_submit(p_title text, p_reason text, p_impact text, p_risk text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['SUPER_ADMIN','DEPT_MANAGER','QA_OFFICER']);
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  insert into public.change_controls (title, reason, impact_assessment, risk_assessment, requested_by, status, created_by, updated_by)
  values (p_title, p_reason, p_impact, p_risk, v_name, 'Pending_Approval', v_actor, v_actor) returning id into v_id;
  return v_id;
end $$;

-- Decision by QA_OFFICER or AUTH_APPROVER. The requester cannot approve (trigger 0049, SELF_APPROVAL_FORBIDDEN).
create or replace function public.wf6_val_change_decide(p_id uuid, p_decision text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.change_controls; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER']);
  if p_decision not in ('Approved','Rejected') then raise exception 'INVALID_DECISION' using errcode = '22023'; end if;
  select * into v from public.change_controls c where c.id = p_id;
  if not found then raise exception 'CHANGE_NOT_FOUND' using errcode = '22023'; end if;
  if v.status <> 'Pending_Approval' then raise exception 'INVALID_STATE' using errcode = '55000'; end if;
  update public.change_controls set status = p_decision, approved_by = v_name, updated_by = v_actor where id = p_id;
  return p_id;
end $$;

create or replace function public.wf6_val_change_list()
returns setof public.change_controls language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','DEPT_MANAGER','QA_OFFICER','LAB_DIRECTOR','AUDITOR','AUTH_APPROVER']);
  return query select c.* from public.change_controls c order by c.created_at, c.id;
end $$;

-- 13. PG-VAL-SUMMARY (counts for the validation summary report) ------------------
create or replace function public.wf6_val_summary(p_project_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER','LAB_DIRECTOR','AUDITOR','SUPER_ADMIN']);
  if p_project_id is null then raise exception 'PROJECT_REQUIRED' using errcode = '22023'; end if;
  return jsonb_build_object(
    'documents', (select count(*) from public.validation_documents d where d.project_id = p_project_id),
    'documents_approved', (select count(*) from public.validation_documents d where d.project_id = p_project_id and d.approved_at is not null),
    'requirements', (select count(*) from public.validation_requirements r join public.validation_documents d on d.id = r.validation_doc_id where d.project_id = p_project_id),
    'tests_approved', (select count(*) from public.validation_tests t where t.approved_at is not null),
    'tests_failed', (select count(*) from public.validation_tests t where t.status = 'Fail'),
    'evidence', (select count(*) from public.validation_evidence e join public.validation_tests t on t.id = e.validation_test_id),
    'open_deviations', (select count(*) from public.validation_deviations v where v.project_id = p_project_id and v.disposition is null),
    'pending_changes', (select count(*) from public.change_controls c where c.status = 'Pending_Approval'));
end $$;

-- 14. Grants: EXECUTE to authenticated only; none to PUBLIC or anon -------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'wf6\_val\_%' escape '\' or p.proname like 'w6\_val\_%' escape '\') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('revoke all on function %s from anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- 15. Self-check -------------------------------------------------------------------
do $$
declare v_anon integer; v_auth_missing integer; v_direct integer; v_fn integer;
begin
  select count(*) into v_fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and (p.proname like 'wf6\_val\_%' escape '\' or p.proname like 'w6\_val\_%' escape '\');
  if v_fn <> 26 then raise exception 'VAL_FUNCTION_COUNT %', v_fn using errcode = 'P0001'; end if;

  select count(*) into v_anon from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and (p.proname like 'wf6\_%' escape '\' or p.proname like 'w6\_%' escape '\')
     and has_function_privilege('anon', p.oid, 'execute');
  if v_anon <> 0 then raise exception 'ANON_EXEC_REMAINS: % functions', v_anon using errcode = 'P0001'; end if;

  select count(*) into v_auth_missing from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and (p.proname like 'wf6\_val\_%' escape '\' or p.proname like 'w6\_val\_%' escape '\')
     and not has_function_privilege('authenticated', p.oid, 'execute');
  if v_auth_missing <> 0 then raise exception 'AUTH_EXEC_MISSING: %', v_auth_missing using errcode = 'P0001'; end if;

  select count(*) into v_direct from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.grantee in ('PUBLIC','anon','authenticated')
     and g.table_name in ('validation_projects','validation_documents','validation_requirements','validation_risk_assessments',
                          'validation_trace_links','validation_tests','validation_evidence','validation_deviations','change_controls');
  if v_direct <> 0 then raise exception 'DIRECT_GRANTS_PRESENT: %', v_direct using errcode = 'P0001'; end if;
end $$;
