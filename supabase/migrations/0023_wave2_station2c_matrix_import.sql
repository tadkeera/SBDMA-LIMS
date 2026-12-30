-- =============================================================================
-- 0023 Wave 2, Station 2C-1 (cumulative, additive; 0022 is NOT edited, it is already applied live)
-- Scope (DEC-70):
--   (a) Correct wf_record_training: status must be one of the CHECK values (Completed / Expired).
--       0022 wrote 'Valid', which violates ck_training_records_status. Found by S2C-07 (station2c_tests.sql).
--   (b) PG-PRD-IMPORT: requesters create/update/disable through RPCs. No physical delete (DEC-09).
--       Adds requesters.active (additive). No new table: requesters already exists in the schema.
--   (c) PG-PRD-TEST-MATRIX: product-to-method/spec link through RPC. No new table: regulatory_spec_links
--       already exists (product_id, test_method_version_id, specification_id, approval_status).
--       Approval is refused unless the method version is Effective and the spec version is approved and in effect (AT-16).
--   Owner condition (DEC-70): a new table only where the schema lacks one. None was needed here.
-- DEC-67: writes only through wf_* RPCs (SECURITY DEFINER, role-checked). No direct write grant to authenticated.
-- T-DB-09 allow-list (40 tables, SELECT-only) is unchanged.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- (a) Training record status: CHECK allows Assigned, In_Progress, Completed, Expired, Revoked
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
  st := case when p_expires_at is not null and p_expires_at < now() then 'Expired' else 'Completed' end;
  insert into public.training_records (user_id, course_id, completed_at, expires_at, status,
                                       evidence_document_id, created_by, updated_by)
  values (p_user_id, p_course_id, p_completed_at, p_expires_at, st, p_evidence_document_id, uid, uid)
  returning id into rid;
  perform public.wf_audit('TRAINING_RECORDED', 'training_records:' || rid, null,
    jsonb_build_object('user_id', p_user_id, 'course_id', p_course_id, 'status', st), p_correlation);
  return jsonb_build_object('ok', true, 'training_record_id', rid, 'status', st, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- (b) PG-PRD-IMPORT: requesters
-- ---------------------------------------------------------------------------
alter table public.requesters add column if not exists active boolean not null default true;

-- Create (p_requester_id null) or update (with expected version). Disable by p_active = false. No delete.
create or replace function public.wf_upsert_requester(
  p_requester_id uuid, p_expected_version integer, p_code text, p_name text, p_contact text,
  p_active boolean, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); rq public.requesters; rid uuid;
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER']);
  if p_name is null or btrim(p_name) = '' then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  if p_code is null or btrim(p_code) = '' then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  if exists (select 1 from public.requesters r where r.code = btrim(p_code) and r.id is distinct from p_requester_id) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_CODE', 'correlation_id', p_correlation);
  end if;
  if p_requester_id is null then
    insert into public.requesters (code, name, contact, active, created_by, updated_by)
    values (btrim(p_code), btrim(p_name), p_contact, coalesce(p_active, true), uid, uid)
    returning id into rid;
    perform public.wf_audit('REQUESTER_CREATED', 'requesters:' || rid, null,
      jsonb_build_object('code', btrim(p_code)), p_correlation);
  else
    select * into rq from public.requesters where id = p_requester_id for update;
    if not found then raise exception 'NOT_FOUND:requester' using errcode = 'P0002'; end if;
    if rq.version <> p_expected_version then
      return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT', 'correlation_id', p_correlation);
    end if;
    update public.requesters
       set code = btrim(p_code), name = btrim(p_name), contact = p_contact,
           active = coalesce(p_active, active), updated_by = uid, updated_at = now(), version = version + 1
     where id = p_requester_id;
    rid := p_requester_id;
    perform public.wf_audit('REQUESTER_UPDATED', 'requesters:' || rid, null,
      jsonb_build_object('active', coalesce(p_active, rq.active)), p_correlation);
  end if;
  return jsonb_build_object('ok', true, 'requester_id', rid, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- (c) PG-PRD-TEST-MATRIX: product to method version and spec version link (regulatory_spec_links)
-- ---------------------------------------------------------------------------
-- Create or update a link. Status Draft may be set by QA_OFFICER or DEPT_MANAGER.
-- Status Approved may be set by QA_OFFICER only, and only when:
--   * the method version is Effective (AT-16), and
--   * the spec version is approved and in effect (w2_spec_version_block_reason is null).
-- Changing a link never changes a spec version pinned to an open sample (BR-03): this function writes only regulatory_spec_links.
create or replace function public.wf_set_matrix_link(
  p_link_id uuid, p_expected_version integer, p_product_id uuid, p_test_method_version_id uuid,
  p_specification_id uuid, p_reference_id uuid, p_approval_status text,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); me text; lk public.regulatory_spec_links; lid uuid; blk text;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if p_approval_status not in ('Draft', 'Approved') then raise exception 'INVALID_STATUS' using errcode = '22023'; end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'NOT_FOUND:product' using errcode = 'P0002';
  end if;
  if p_approval_status = 'Approved' then
    if not public.wf_has_role(array['QA_OFFICER']) then
      perform public.wf_audit('MATRIX_REFUSED', 'products:' || p_product_id, 'APPROVAL_REQUIRES_QA',
        jsonb_build_object('approval_status', p_approval_status), p_correlation);
      return jsonb_build_object('ok', false, 'code', 'APPROVAL_REQUIRES_QA', 'correlation_id', p_correlation);
    end if;
    if not exists (select 1 from public.method_versions mv where mv.id = p_test_method_version_id and mv.approval_status = 'Effective') then
      perform public.wf_audit('MATRIX_REFUSED', 'products:' || p_product_id, 'METHOD_VERSION_NOT_EFFECTIVE',
        jsonb_build_object('method_version_id', p_test_method_version_id), p_correlation);
      return jsonb_build_object('ok', false, 'code', 'METHOD_VERSION_NOT_EFFECTIVE', 'correlation_id', p_correlation);
    end if;
    blk := public.w2_spec_version_block_reason(p_specification_id);
    if blk is not null then
      perform public.wf_audit('MATRIX_REFUSED', 'products:' || p_product_id, blk,
        jsonb_build_object('specification_id', p_specification_id), p_correlation);
      return jsonb_build_object('ok', false, 'code', blk, 'correlation_id', p_correlation);
    end if;
  end if;
  select username into me from public.users where id = uid;
  if p_link_id is null then
    insert into public.regulatory_spec_links (reference_id, test_method_version_id, product_id, specification_id,
                                              approval_status, approved_by, approved_at, created_by, updated_by)
    values (p_reference_id, p_test_method_version_id, p_product_id, p_specification_id, p_approval_status,
            case when p_approval_status = 'Approved' then me end,
            case when p_approval_status = 'Approved' then now() end, uid, uid)
    returning id into lid;
    perform public.wf_audit('MATRIX_LINK_CREATED', 'regulatory_spec_links:' || lid, null,
      jsonb_build_object('product_id', p_product_id, 'approval_status', p_approval_status), p_correlation);
  else
    select * into lk from public.regulatory_spec_links where id = p_link_id for update;
    if not found then raise exception 'NOT_FOUND:matrix_link' using errcode = 'P0002'; end if;
    if lk.version <> p_expected_version then
      return jsonb_build_object('ok', false, 'code', 'VERSION_CONFLICT', 'correlation_id', p_correlation);
    end if;
    update public.regulatory_spec_links
       set reference_id = p_reference_id, test_method_version_id = p_test_method_version_id,
           product_id = p_product_id, specification_id = p_specification_id,
           approval_status = p_approval_status,
           approved_by = case when p_approval_status = 'Approved' then me else null end,
           approved_at = case when p_approval_status = 'Approved' then now() else null end,
           updated_by = uid, updated_at = now(), version = version + 1
     where id = p_link_id;
    lid := p_link_id;
    perform public.wf_audit('MATRIX_LINK_UPDATED', 'regulatory_spec_links:' || lid, null,
      jsonb_build_object('approval_status', p_approval_status), p_correlation);
  end if;
  return jsonb_build_object('ok', true, 'link_id', lid, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- Grants: app roles only; no anon; no direct write grant (DEC-67).
-- ---------------------------------------------------------------------------
revoke all on function public.wf_record_training(uuid,uuid,timestamptz,timestamptz,uuid,uuid) from public, anon;
grant execute on function public.wf_record_training(uuid,uuid,timestamptz,timestamptz,uuid,uuid) to authenticated;
revoke all on function public.wf_upsert_requester(uuid,integer,text,text,text,boolean,uuid) from public, anon;
grant execute on function public.wf_upsert_requester(uuid,integer,text,text,text,boolean,uuid) to authenticated;
revoke all on function public.wf_set_matrix_link(uuid,integer,uuid,uuid,uuid,uuid,text,uuid) from public, anon;
grant execute on function public.wf_set_matrix_link(uuid,integer,uuid,uuid,uuid,uuid,text,uuid) to authenticated;
