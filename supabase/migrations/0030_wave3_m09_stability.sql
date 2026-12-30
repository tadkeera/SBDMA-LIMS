-- 0030 Wave 3, Station 3A, M09 (DEC-74). Additive only. Does not touch 0001..0029.
-- Minimum sequence (owner decision, DEC-74 item 4), on the existing tables:
--   protocol (Draft -> Approved) -> study (Planned -> Active, needs an approved protocol and >= 1 timepoint)
--   -> timepoint (Scheduled) -> pull (Pulled, linked to a sample of the study batch, chamber must be Active).
-- Trends and reports are derived read-only outputs (3C-5). Not in this migration.
-- Legacy text columns protocol_id (studies) and condition_id (timepoints) are empty and unused. The uuid columns
-- protocol_uuid and condition_uuid are the ones used. Nothing is dropped.

alter table public.stability_timepoints add column if not exists sample_id uuid references public.samples(id) on delete restrict;
alter table public.stability_timepoints add column if not exists pulled_at timestamptz;
alter table public.stability_timepoints add column if not exists pulled_by uuid references public.users(id) on delete restrict;

-- ---------------------------------------------------------------------------
-- 1. Protocols and chambers
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_stability_protocol(
  p_code text, p_title text, p_study_type text, p_version_label text, p_document_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare pid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null or nullif(btrim(coalesce(p_title, '')), '') is null then
    raise exception 'CODE_AND_TITLE_REQUIRED' using errcode = '22023';
  end if;
  insert into public.stability_protocols (protocol_code, title, study_type, version_label, status, document_id, created_by, updated_by)
  values (p_code, p_title, p_study_type, coalesce(p_version_label, 'v1'), 'Draft', p_document_id, uid, uid) returning id into pid;
  perform public.wf_audit('STABILITY_PROTOCOL_CREATED', 'stability_protocols:' || pid, null, jsonb_build_object('code', p_code), p_correlation);
  return pid;
end $$;

create or replace function public.wf_approve_stability_protocol(
  p_protocol_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare pr public.stability_protocols; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into pr from public.stability_protocols where id = p_protocol_id;
  if not found then raise exception 'NOT_FOUND:protocol' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if pr.status not in ('Draft', 'Under_Review') then raise exception 'PROTOCOL_NOT_APPROVABLE' using errcode = 'P0001'; end if;
  update public.stability_protocols
     set status = 'Approved', approved_by_user_id = uid, approved_at = now(), updated_by = uid, updated_at = now(), version = version + 1
   where id = p_protocol_id;
  perform public.wf_audit('STABILITY_PROTOCOL_APPROVED', 'stability_protocols:' || p_protocol_id, p_reason, null, p_correlation);
  return jsonb_build_object('ok', true, 'status', 'Approved');
end $$;

create or replace function public.wf_create_stability_chamber(
  p_chamber_code text, p_name text, p_site_id uuid, p_temp_target_c numeric, p_temp_tolerance_c numeric,
  p_rh_target_pct numeric, p_rh_tolerance_pct numeric, p_instrument_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare cid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'INSTRUMENT_OFFICER']);
  if nullif(btrim(coalesce(p_chamber_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  insert into public.stability_chambers (chamber_code, name, site_id, instrument_id, temp_target_c, temp_tolerance_c,
                                         rh_target_pct, rh_tolerance_pct, status, created_by, updated_by)
  values (p_chamber_code, coalesce(p_name, p_chamber_code), p_site_id, p_instrument_id, p_temp_target_c, p_temp_tolerance_c,
          p_rh_target_pct, p_rh_tolerance_pct, 'Active', uid, uid) returning id into cid;
  perform public.wf_audit('STABILITY_CHAMBER_CREATED', 'stability_chambers:' || cid, null, jsonb_build_object('code', p_chamber_code), p_correlation);
  return cid;
end $$;

create or replace function public.wf_set_chamber_status(
  p_chamber_id uuid, p_status text, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare cur text; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'INSTRUMENT_OFFICER']);
  select status into cur from public.stability_chambers where id = p_chamber_id for update;
  if cur is null then raise exception 'NOT_FOUND:chamber' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  update public.stability_chambers set status = p_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_chamber_id;
  perform public.wf_audit('CHAMBER_STATUS_CHANGED', 'stability_chambers:' || p_chamber_id, p_reason,
    jsonb_build_object('from', cur, 'to', p_status), p_correlation);
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

create or replace function public.wf_create_stability_condition(
  p_code text, p_label_en text, p_ich_zone text, p_temp_c numeric, p_rh_pct numeric, p_chamber_id uuid,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare cid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  insert into public.stability_conditions (code, label_en, ich_zone, temp_c, rh_pct, chamber_id, is_active, created_by, updated_by)
  values (p_code, coalesce(p_label_en, p_code), p_ich_zone, p_temp_c, p_rh_pct, p_chamber_id, true, uid, uid) returning id into cid;
  perform public.wf_audit('STABILITY_CONDITION_CREATED', 'stability_conditions:' || cid, null, jsonb_build_object('code', p_code), p_correlation);
  return cid;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Studies and timepoints
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_stability_study(
  p_protocol_id uuid, p_product_id uuid, p_batch_id uuid, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare sid uuid; uid uuid := public.current_app_user_id(); pr public.stability_protocols;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  select * into pr from public.stability_protocols where id = p_protocol_id;
  if not found then raise exception 'NOT_FOUND:protocol' using errcode = 'P0002'; end if;
  if pr.status not in ('Approved', 'Effective') then raise exception 'PROTOCOL_NOT_APPROVED' using errcode = 'P0001'; end if;
  insert into public.stability_studies (protocol_uuid, product_id, batch_id, status, created_by, updated_by)
  values (p_protocol_id, p_product_id, p_batch_id, 'Planned', uid, uid) returning id into sid;
  perform public.wf_audit('STABILITY_STUDY_CREATED', 'stability_studies:' || sid, null, jsonb_build_object('protocol_id', p_protocol_id), p_correlation);
  return sid;
end $$;

create or replace function public.wf_add_stability_timepoint(
  p_study_id uuid, p_target text, p_condition_id uuid, p_chamber_id uuid, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare tid uuid; uid uuid := public.current_app_user_id(); st text; ch_status text; cond public.stability_conditions;
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  select status into st from public.stability_studies where id = p_study_id;
  if st is null then raise exception 'NOT_FOUND:study' using errcode = 'P0002'; end if;
  if st not in ('Planned', 'Active') then raise exception 'STUDY_NOT_OPEN' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(p_target, '')), '') is null then raise exception 'TARGET_REQUIRED' using errcode = '22023'; end if;
  select status into ch_status from public.stability_chambers where id = p_chamber_id;
  if ch_status is null then raise exception 'NOT_FOUND:chamber' using errcode = 'P0002'; end if;
  if ch_status <> 'Active' then raise exception 'CHAMBER_NOT_ACTIVE' using errcode = 'P0001'; end if;
  select * into cond from public.stability_conditions where id = p_condition_id;
  if not found then raise exception 'NOT_FOUND:condition' using errcode = 'P0002'; end if;
  if cond.chamber_id is not null and cond.chamber_id <> p_chamber_id then raise exception 'CONDITION_CHAMBER_MISMATCH' using errcode = 'P0001'; end if;
  insert into public.stability_timepoints (study_id, target, condition_uuid, chamber_id, status, created_by, updated_by)
  values (p_study_id, p_target, p_condition_id, p_chamber_id, 'Scheduled', uid, uid) returning id into tid;
  perform public.wf_audit('STABILITY_TIMEPOINT_ADDED', 'stability_timepoints:' || tid, null, jsonb_build_object('study_id', p_study_id, 'target', p_target), p_correlation);
  return tid;
end $$;

create or replace function public.wf_activate_stability_study(p_study_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare sd public.stability_studies; pstatus text; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER']);
  select * into sd from public.stability_studies where id = p_study_id for update;
  if not found then raise exception 'NOT_FOUND:study' using errcode = 'P0002'; end if;
  if sd.status <> 'Planned' then raise exception 'STUDY_NOT_PLANNED' using errcode = 'P0001'; end if;
  select status into pstatus from public.stability_protocols where id = sd.protocol_uuid;
  if pstatus not in ('Approved', 'Effective') then raise exception 'PROTOCOL_NOT_APPROVED' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.stability_timepoints where study_id = p_study_id) then
    raise exception 'NO_TIMEPOINTS' using errcode = 'P0001';
  end if;
  update public.stability_studies set status = 'Active', updated_by = uid, updated_at = now(), version = version + 1 where id = p_study_id;
  perform public.wf_audit('STABILITY_STUDY_ACTIVATED', 'stability_studies:' || p_study_id, null, null, p_correlation);
  return jsonb_build_object('ok', true, 'status', 'Active');
end $$;

-- Pull a timepoint: link it to a sample of the study batch. Refusals are business refusals (audited).
create or replace function public.wf_pull_stability_timepoint(
  p_timepoint_id uuid, p_sample_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  tp public.stability_timepoints; sd public.stability_studies; ch_status text; smp public.samples;
  uid uuid := public.current_app_user_id(); code text := null;
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER']);
  select * into tp from public.stability_timepoints where id = p_timepoint_id for update;
  if not found then raise exception 'NOT_FOUND:timepoint' using errcode = 'P0002'; end if;
  select * into sd from public.stability_studies where id = tp.study_id;
  select status into ch_status from public.stability_chambers where id = tp.chamber_id;
  select * into smp from public.samples where id = p_sample_id;
  if tp.status <> 'Scheduled' then code := 'TIMEPOINT_NOT_SCHEDULED';
  elsif sd.status <> 'Active' then code := 'STUDY_NOT_ACTIVE';
  elsif ch_status is distinct from 'Active' then code := 'CHAMBER_NOT_ACTIVE';
  elsif smp.id is null then code := 'SAMPLE_NOT_FOUND';
  elsif smp.batch_id is distinct from sd.batch_id then code := 'SAMPLE_NOT_IN_STUDY_BATCH';
  end if;
  if code is not null then
    perform public.wf_audit('STABILITY_PULL_REFUSED', 'stability_timepoints:' || p_timepoint_id, code,
      jsonb_build_object('sample_id', p_sample_id), p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;
  update public.stability_timepoints
     set status = 'Pulled', sample_id = p_sample_id, actual_date = current_date, pulled_at = now(), pulled_by = uid,
         updated_by = uid, updated_at = now(), version = version + 1
   where id = p_timepoint_id;
  perform public.wf_audit('STABILITY_PULLED', 'stability_timepoints:' || p_timepoint_id, null,
    jsonb_build_object('sample_id', p_sample_id), p_correlation);
  return jsonb_build_object('ok', true, 'status', 'Pulled', 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 3. Grants
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select unnest(array[
      'wf_create_stability_protocol(text,text,text,text,uuid,uuid)',
      'wf_approve_stability_protocol(uuid,text,uuid)',
      'wf_create_stability_chamber(text,text,uuid,numeric,numeric,numeric,numeric,uuid,uuid)',
      'wf_set_chamber_status(uuid,text,text,uuid)',
      'wf_create_stability_condition(text,text,text,numeric,numeric,uuid,uuid)',
      'wf_create_stability_study(uuid,uuid,uuid,uuid)',
      'wf_add_stability_timepoint(uuid,text,uuid,uuid,uuid)',
      'wf_activate_stability_study(uuid,uuid)',
      'wf_pull_stability_timepoint(uuid,uuid,uuid)']) loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
end $$;
grant execute on function public.wf_create_stability_protocol(text,text,text,text,uuid,uuid) to authenticated;
grant execute on function public.wf_approve_stability_protocol(uuid,text,uuid) to authenticated;
grant execute on function public.wf_create_stability_chamber(text,text,uuid,numeric,numeric,numeric,numeric,uuid,uuid) to authenticated;
grant execute on function public.wf_set_chamber_status(uuid,text,text,uuid) to authenticated;
grant execute on function public.wf_create_stability_condition(text,text,text,numeric,numeric,uuid,uuid) to authenticated;
grant execute on function public.wf_create_stability_study(uuid,uuid,uuid,uuid) to authenticated;
grant execute on function public.wf_add_stability_timepoint(uuid,text,uuid,uuid,uuid) to authenticated;
grant execute on function public.wf_activate_stability_study(uuid,uuid) to authenticated;
grant execute on function public.wf_pull_stability_timepoint(uuid,uuid,uuid) to authenticated;
