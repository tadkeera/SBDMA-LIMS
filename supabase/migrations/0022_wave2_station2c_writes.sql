-- =============================================================================
-- 0022 Wave 2, Station 2C (cumulative, additive)
-- Owner decisions DEC-70 items 1.2, 1.3, 1.4:
--   (a) tighten the Wave 1 evidence insert policy so Wave 1 cannot write into the Wave 2 folders;
--   (b) document-type match checks in wf_record_* (certificate and training evidence);
--   (c) write RPCs for batches (PG-PRD-BATCH) and training courses/records (PG-TRN-COURSES, PG-TRN-MATRIX, PG-TRN-EXPIRY).
-- DEC-67: writes only through wf_* RPCs (SECURITY DEFINER, role-checked). No direct write grant to authenticated.
-- T-DB-09 allow-list (40 tables, SELECT-only) is unchanged.
-- Not in this file: PG-PRD-TEST-MATRIX and PG-PRD-IMPORT (no matching table in the schema; design pending).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Storage: Wave 1 insert policy excludes the Wave 2 evidence folders
--    (Wave 2 folders are written only by their owning role under 0021 sbdma_evidence_insert_w2).
--    Wave 1 keeps evidence/% for RECEPTION_OFFICER and QA_OFFICER.
-- ---------------------------------------------------------------------------
drop policy if exists sbdma_evidence_insert on storage.objects;
create policy sbdma_evidence_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'sbdma-files'
    and name like 'evidence/%'
    and name not like 'evidence/calibration_cert/%'
    and name not like 'evidence/training_record/%'
    and public.wf_has_role(array['RECEPTION_OFFICER', 'QA_OFFICER'])
  );

-- ---------------------------------------------------------------------------
-- 2. wf_record_competency: evidence document must be of type TRAINING_RECORD when supplied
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
  if p_evidence_document_id is not null and not exists (
       select 1 from public.documents d where d.id = p_evidence_document_id and d.type = 'TRAINING_RECORD') then
    raise exception 'DOCUMENT_TYPE_MISMATCH' using errcode = '22023';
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

-- ---------------------------------------------------------------------------
-- 3. Batches (PG-PRD-BATCH). Roles per approved spec: RECEPTION_OFFICER registers at receipt;
--    DEPT_MANAGER and QA_OFFICER may also register. Batch numbers are unique per product.
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_batch(
  p_product_id uuid, p_batch_no text, p_mfg_date date, p_expiry_date date,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); bid uuid;
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER']);
  if p_batch_no is null or btrim(p_batch_no) = '' then raise exception 'BATCH_NO_REQUIRED' using errcode = '22023'; end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'NOT_FOUND:product' using errcode = 'P0002';
  end if;
  if p_expiry_date is not null and p_mfg_date is not null and p_expiry_date <= p_mfg_date then
    raise exception 'EXPIRY_BEFORE_MFG' using errcode = '22023';
  end if;
  if exists (select 1 from public.batches where product_id = p_product_id and batch_no = btrim(p_batch_no)) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_BATCH', 'correlation_id', p_correlation);
  end if;
  insert into public.batches (product_id, batch_no, mfg_date, expiry_date, created_by, updated_by)
  values (p_product_id, btrim(p_batch_no), p_mfg_date, p_expiry_date, uid, uid)
  returning id into bid;
  perform public.wf_audit('BATCH_CREATED', 'batches:' || bid, null,
    jsonb_build_object('product_id', p_product_id, 'batch_no', btrim(p_batch_no)), p_correlation);
  return jsonb_build_object('ok', true, 'batch_id', bid, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 4. Training courses (PG-TRN-COURSES): create, update (with version check), deactivate.
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_training_course(
  p_code text, p_title text, p_description text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); cid uuid;
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'QA_OFFICER']);
  if p_code is null or btrim(p_code) = '' or p_title is null or btrim(p_title) = '' then
    raise exception 'COURSE_FIELDS_REQUIRED' using errcode = '22023';
  end if;
  if exists (select 1 from public.training_courses where code = btrim(p_code)) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_COURSE', 'correlation_id', p_correlation);
  end if;
  insert into public.training_courses (code, title, description, active, created_by, updated_by)
  values (btrim(p_code), btrim(p_title), p_description, true, uid, uid)
  returning id into cid;
  perform public.wf_audit('COURSE_CREATED', 'training_courses:' || cid, null,
    jsonb_build_object('code', btrim(p_code)), p_correlation);
  return jsonb_build_object('ok', true, 'course_id', cid, 'correlation_id', p_correlation);
end $$;

create or replace function public.wf_update_training_course(
  p_course_id uuid, p_expected_version integer, p_title text, p_description text, p_active boolean,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); c public.training_courses;
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR', 'QA_OFFICER']);
  select * into c from public.training_courses where id = p_course_id for update;
  if not found then raise exception 'NOT_FOUND:course' using errcode = 'P0002'; end if;
  if c.version <> p_expected_version then
    return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT', 'correlation_id', p_correlation);
  end if;
  update public.training_courses
     set title = coalesce(nullif(btrim(p_title), ''), title),
         description = coalesce(p_description, description),
         active = coalesce(p_active, active),
         updated_by = uid, updated_at = now(), version = version + 1
   where id = p_course_id;
  perform public.wf_audit('COURSE_UPDATED', 'training_courses:' || p_course_id, null,
    jsonb_build_object('active', coalesce(p_active, c.active)), p_correlation);
  return jsonb_build_object('ok', true, 'course_id', p_course_id, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 5. Training records (PG-TRN-MATRIX, PG-TRN-EXPIRY): TRAINING_COORDINATOR records completion.
--    Evidence document, when supplied, must be of type TRAINING_RECORD.
-- ---------------------------------------------------------------------------
create or replace function public.wf_record_training(
  p_user_id uuid, p_course_id uuid, p_completed_at timestamptz, p_expires_at timestamptz,
  p_evidence_document_id uuid default null, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); rid uuid; st text;
begin
  perform public.wf_require_role(array['TRAINING_COORDINATOR']);
  if not exists (select 1 from public.training_courses where id = p_course_id and active) then
    raise exception 'NOT_FOUND:active_course' using errcode = 'P0002';
  end if;
  if p_expires_at is not null and p_completed_at is not null and p_expires_at <= p_completed_at then
    raise exception 'EXPIRY_BEFORE_COMPLETION' using errcode = '22023';
  end if;
  if p_evidence_document_id is not null and not exists (
       select 1 from public.documents d where d.id = p_evidence_document_id and d.type = 'TRAINING_RECORD') then
    raise exception 'DOCUMENT_TYPE_MISMATCH' using errcode = '22023';
  end if;
  st := case when p_expires_at is not null and p_expires_at < now() then 'Expired' else 'Valid' end;
  insert into public.training_records (user_id, course_id, completed_at, expires_at, status,
                                       evidence_document_id, created_by, updated_by)
  values (p_user_id, p_course_id, p_completed_at, p_expires_at, st, p_evidence_document_id, uid, uid)
  returning id into rid;
  perform public.wf_audit('TRAINING_RECORDED', 'training_records:' || rid, null,
    jsonb_build_object('user_id', p_user_id, 'course_id', p_course_id, 'status', st), p_correlation);
  return jsonb_build_object('ok', true, 'training_record_id', rid, 'status', st, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 6. Grants: app roles reach these RPCs only; anon and public get nothing.
-- ---------------------------------------------------------------------------
revoke all on function public.wf_record_competency(uuid,text,text,date,uuid,uuid,uuid) from public, anon;
grant execute on function public.wf_record_competency(uuid,text,text,date,uuid,uuid,uuid) to authenticated;
revoke all on function public.wf_create_batch(uuid,text,date,date,uuid) from public, anon;
grant execute on function public.wf_create_batch(uuid,text,date,date,uuid) to authenticated;
revoke all on function public.wf_create_training_course(text,text,text,uuid) from public, anon;
grant execute on function public.wf_create_training_course(text,text,text,uuid) to authenticated;
revoke all on function public.wf_update_training_course(uuid,integer,text,text,boolean,uuid) from public, anon;
grant execute on function public.wf_update_training_course(uuid,integer,text,text,boolean,uuid) to authenticated;
revoke all on function public.wf_record_training(uuid,uuid,timestamptz,timestamptz,uuid,uuid) from public, anon;
grant execute on function public.wf_record_training(uuid,uuid,timestamptz,timestamptz,uuid,uuid) to authenticated;
