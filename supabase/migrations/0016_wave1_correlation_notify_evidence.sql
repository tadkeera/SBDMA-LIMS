-- 0016 Wave 1, Station 1B (DEC-64, DEC-65). Additive, plus replacement of 0015 functions (same signatures).
-- Does not modify 0001..0014. 0015 tables are unchanged.
--
--  1. audit_events.correlation_id (nullable uuid). The append-only rule (DEC-14) forbids UPDATE and DELETE, not an
--     added nullable column. wf_audit writes the correlation id to this column; reason holds only the human text.
--  2. custody_condition_codes: four PROVISIONAL codes (owner list). source_status marks them as pending lab (F5).
--     Acknowledgement validates the condition code against active rows (no CHECK constraint; the list is editable).
--  3. notifications: QA_OFFICER alerts for rejection, hold and custody non-conformance, in the same transaction.
--  4. Evidence: documents row (storage_key, content_hash) + sample_evidence_links (append-only). Storage policies on the
--     private bucket sbdma-files, limited to keys under evidence/ and to the roles that may attach evidence.
--  5. Requests: create (Draft) and submit (Draft -> Submitted) only.
--  6. ROLE GATE (AT-13, AT-33): each write RPC also checks the role list from the approved page spec
--     (PAGE_SPEC_MASTER_APPROVED_173.csv, column "Roles allowed"). has_perm() alone was too coarse: ANALYST holds
--     create and edit, but the spec gives receiving to RECEPTION_OFFICER only.

-- ---------------------------------------------------------------------------
-- 0. Role helpers
-- ---------------------------------------------------------------------------
create or replace function public.wf_has_role(p_roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = public.current_app_user_id() and r.code = any(p_roles))
$$;

create or replace function public.wf_require_role(p_roles text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.wf_has_role(p_roles) then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Correlation id on the audit trail
-- ---------------------------------------------------------------------------
alter table public.audit_events add column if not exists correlation_id uuid;

create or replace function public.wf_audit(p_action text, p_entity text, p_reason text, p_after jsonb, p_corr uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.current_app_user_id();
begin
  insert into public.audit_events (actor, action, entity, after_hash, reason, occurred_at, created_by, updated_by, correlation_id)
  values (
    coalesce((select u.username from public.users u where u.id = uid), 'system'),
    p_action,
    p_entity,
    encode(sha256(convert_to(coalesce(p_after::text, ''), 'UTF8')), 'hex'),
    nullif(btrim(coalesce(p_reason, '')), ''),
    now(), uid, uid, p_corr);
end $$;

-- ---------------------------------------------------------------------------
-- 2. Provisional custody condition codes (owner list, pending lab F5)
-- ---------------------------------------------------------------------------
alter table public.custody_condition_codes add column if not exists source_status text;

insert into public.custody_condition_codes (code, label_ar, label_en, active, source_status)
select v.code, v.label_ar, v.label_en, true, 'PROVISIONAL_PENDING_LAB'
from (values
  ('INTACT',          'سليمة',                 'Intact'),
  ('SEAL_BROKEN',     'الختم مكسور',           'Seal broken'),
  ('DAMAGED',         'تالفة',                 'Damaged'),
  ('TEMP_EXCURSION',  'خروج عن درجة الحرارة',  'Temperature excursion')
) as v(code, label_ar, label_en)
where not exists (select 1 from public.custody_condition_codes c where c.code = v.code);

-- ---------------------------------------------------------------------------
-- 3. QA notifications (same transaction as the change)
-- ---------------------------------------------------------------------------
create or replace function public.wf_notify_qa(p_type text, p_ref text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer; uid uuid := public.current_app_user_id();
begin
  insert into public.notifications (recipient_id, type, payload_ref, status, created_by, updated_by)
  select distinct ur.user_id, p_type, p_ref, 'Unread', uid, uid
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join public.users u on u.id = ur.user_id
  where r.code = 'QA_OFFICER' and u.status = 'Active';
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Evidence link table (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.sample_evidence_links (
  id uuid primary key default gen_random_uuid(),
  sample_id uuid not null references public.samples(id),
  document_id uuid not null references public.documents(id),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);
drop trigger if exists trg_append_only on public.sample_evidence_links;
create trigger trg_append_only before update or delete on public.sample_evidence_links
  for each row execute function public.forbid_mutation();
alter table public.sample_evidence_links enable row level security;
drop policy if exists sample_evidence_links_read on public.sample_evidence_links;
create policy sample_evidence_links_read on public.sample_evidence_links
  for select to authenticated using (public.has_perm('view'));
revoke insert, update, delete on public.sample_evidence_links from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Sample writes (replace 0015 bodies; same signatures; role gate added)
-- ---------------------------------------------------------------------------

-- AT-01: receive. Spec: RECEPTION_OFFICER only.
create or replace function public.wf_receive_sample(
  p_request_id uuid, p_type text, p_product_id uuid, p_batch_id uuid,
  p_quantity numeric, p_unit_code text, p_seal_status text, p_location_id uuid,
  p_duplicate_justification text default null, p_notes text default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; req public.test_requests; sid uuid; sno text; dup int; unit_id_v uuid;
begin
  perform public.wf_require('create');
  perform public.wf_require_role(array['RECEPTION_OFFICER']);
  uid := public.current_app_user_id();
  select * into req from public.test_requests where id = p_request_id;
  if not found then raise exception 'NOT_FOUND:request' using errcode = 'P0002'; end if;
  if req.status is distinct from 'Submitted' then raise exception 'REQUEST_NOT_OPEN' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'INVALID_QUANTITY' using errcode = '22023'; end if;
  select u.id into unit_id_v from public.units_of_measure u where u.code = p_unit_code and u.is_active;
  if unit_id_v is null then
    raise exception 'UNKNOWN_UNIT' using errcode = '22023';
  end if;
  if p_type is null then raise exception 'TYPE_REQUIRED' using errcode = '22023'; end if;
  if p_seal_status is null then raise exception 'SEAL_STATUS_REQUIRED' using errcode = '22023'; end if;

  select count(*) into dup from public.samples s
   where s.request_id = p_request_id
     and s.product_id is not distinct from p_product_id
     and s.batch_id is not distinct from p_batch_id;
  if dup > 0 and nullif(btrim(coalesce(p_duplicate_justification, '')), '') is null then
    raise exception 'DUPLICATE_INTAKE' using errcode = '23505';
  end if;

  sno := 'SMP-' || to_char(now() at time zone 'UTC', 'YYYY') || '-' || lpad(nextval('public.seq_sample_no')::text, 5, '0');
  insert into public.samples (sample_no, request_id, type, product_id, batch_id, status)
  values (sno, p_request_id, p_type, p_product_id, p_batch_id, 'Received')
  returning id into sid;
  insert into public.sample_containers (sample_id, barcode, quantity, unit_id, seal_status)
  values (sid, sno || '-C01', p_quantity, unit_id_v, p_seal_status);
  insert into public.custody_events (sample_id, event_type, to_user_id, to_location_id, event_at_utc, seal_status, notes)
  values (sid, 'RECEIVED', uid, p_location_id, clock_timestamp(), p_seal_status, p_notes);
  perform public.wf_audit('SAMPLE_RECEIVED', 'samples:' || sid, p_duplicate_justification,
    jsonb_build_object('sample_no', sno, 'status', 'Received', 'seal_status', p_seal_status, 'quantity', p_quantity, 'unit', p_unit_code),
    p_correlation);
  return jsonb_build_object('sample_id', sid, 'sample_no', sno, 'status', 'Received');
end $$;

-- AT-02: accession decisions. Spec: reception and department manager accession; reception rejects or holds;
-- QA releases a hold (On_Hold -> out). A QA notification is created on Rejected and On_Hold.
create or replace function public.wf_set_sample_status(
  p_sample_id uuid, p_expected_version integer, p_to text, p_reason text default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; blockers text[];
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  -- Authorisation runs before the state check, so a role outside the gate is refused whatever the sample state.
  if s.status = 'On_Hold' then
    perform public.wf_require('review');
    perform public.wf_require_role(array['QA_OFFICER']);
  else
    perform public.wf_require('edit');
    if p_to in ('Under_Accession', 'Accepted', 'Registered') then
      perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER']);
    else
      perform public.wf_require_role(array['RECEPTION_OFFICER', 'QA_OFFICER']);
    end if;
  end if;
  if not public.wf_sample_transition_allowed(s.status, p_to) then
    raise exception 'ILLEGAL_TRANSITION:%->%', s.status, p_to using errcode = '22023';
  end if;
  if p_to in ('Rejected', 'On_Hold') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_to = 'Accepted' then
    blockers := public.wf_accept_blockers(s.id);
    if coalesce(array_length(blockers, 1), 0) > 0 then
      raise exception 'ACCEPT_BLOCKED:%', array_to_string(blockers, ',') using errcode = '22023';
    end if;
  end if;
  update public.samples set status = p_to where id = s.id;
  perform public.wf_audit('SAMPLE_STATUS', 'samples:' || s.id, p_reason,
    jsonb_build_object('from', s.status, 'to', p_to, 'version', s.version + 1), p_correlation);
  if p_to in ('Rejected', 'On_Hold') then
    perform public.wf_notify_qa('SAMPLE_' || upper(p_to), s.id::text);
  end if;
  return jsonb_build_object('sample_id', s.id, 'status', p_to);
end $$;

-- Storage movement. Spec: reception and department manager; analyst only for samples in their custody.
create or replace function public.wf_move_sample(
  p_sample_id uuid, p_expected_version integer, p_to_location_id uuid, p_reason text,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid; to_code text; from_code text; from_loc uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('edit');
  uid := public.current_app_user_id();
  if not public.wf_has_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER']) then
    perform public.wf_require_role(array['ANALYST']);
    if (select c.custodian from public.wf_custody_state(s.id) c) is distinct from uid then
      raise exception 'NOT_CUSTODIAN' using errcode = '42501';
    end if;
  end if;
  if s.status in ('Rejected', 'Cancelled', 'Archived') then raise exception 'SAMPLE_CLOSED' using errcode = '22023'; end if;
  select l.code into to_code from public.locations l where l.id = p_to_location_id;
  if not found then raise exception 'NOT_FOUND:location' using errcode = 'P0002'; end if;
  select ce.to_location_id into from_loc from public.custody_events ce
   where ce.sample_id = s.id and ce.to_location_id is not null order by ce.event_at_utc desc, ce.created_at desc limit 1;
  select l.code into from_code from public.locations l where l.id = from_loc;
  insert into public.sample_movements ("from", to_location, actor_id, occurred_at, reason)
  values (from_code, to_code, uid, now(), p_reason);
  insert into public.custody_events (sample_id, event_type, from_user_id, to_user_id, from_location_id, to_location_id, event_at_utc, notes)
  values (s.id, 'MOVED', uid, null, from_loc, p_to_location_id, clock_timestamp(), p_reason);
  update public.samples set updated_at = now() where id = s.id;
  perform public.wf_audit('SAMPLE_MOVED', 'samples:' || s.id, p_reason,
    jsonb_build_object('from', from_code, 'to', to_code), p_correlation);
  return jsonb_build_object('sample_id', s.id, 'to_location', to_code);
end $$;

-- AT-30: handover by the active custodian. Spec: reception, department manager, analyst (return).
create or replace function public.wf_handover_custody(
  p_sample_id uuid, p_expected_version integer, p_to_user_id uuid, p_to_location_id uuid,
  p_seal_status text, p_notes text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid; cust uuid; pend uuid; eid uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('edit');
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'ANALYST']);
  uid := public.current_app_user_id();
  if s.status in ('Rejected', 'Cancelled', 'Archived') then raise exception 'SAMPLE_CLOSED' using errcode = '22023'; end if;
  if p_seal_status is null then raise exception 'SEAL_STATUS_REQUIRED' using errcode = '22023'; end if;
  if p_to_user_id = uid then raise exception 'SELF_HANDOVER' using errcode = '22023'; end if;
  if not exists (select 1 from public.users u where u.id = p_to_user_id and u.status = 'Active') then
    raise exception 'NOT_FOUND:recipient' using errcode = 'P0002';
  end if;
  select * into cust, pend from public.wf_custody_state(s.id);
  if pend is not null then raise exception 'HANDOVER_PENDING' using errcode = '22023'; end if;
  if cust is distinct from uid then raise exception 'NOT_CUSTODIAN' using errcode = '42501'; end if;
  insert into public.custody_events (sample_id, event_type, from_user_id, to_user_id, to_location_id, seal_status, event_at_utc, notes)
  values (s.id, 'HANDOVER', uid, p_to_user_id, p_to_location_id, p_seal_status, clock_timestamp(), p_notes)
  returning id into eid;
  update public.samples set updated_at = now() where id = s.id;
  perform public.wf_audit('CUSTODY_HANDOVER', 'samples:' || s.id, p_notes,
    jsonb_build_object('event_id', eid, 'to_user', p_to_user_id, 'seal_status', p_seal_status), p_correlation);
  return jsonb_build_object('event_id', eid, 'sample_id', s.id);
end $$;

-- AT-30 / AT-32: recipient acknowledges. Spec: reception, analyst (receive), department manager.
-- Validates the condition code (when given). A seal mismatch opens a quality event, links it, holds the sample, notifies QA.
create or replace function public.wf_acknowledge_custody(
  p_handover_event_id uuid, p_observed_seal_status text, p_condition_code text default null,
  p_notes text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare ev public.custody_events; s public.samples; uid uuid; ack_id uuid; qid uuid;
        mismatch boolean; new_status text;
begin
  perform public.wf_require('view');
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'ANALYST']);
  uid := public.current_app_user_id();
  select * into ev from public.custody_events where id = p_handover_event_id;
  if not found then raise exception 'NOT_FOUND:handover' using errcode = 'P0002'; end if;
  if ev.event_type <> 'HANDOVER' then raise exception 'NOT_A_HANDOVER' using errcode = '22023'; end if;
  if ev.to_user_id is distinct from uid then raise exception 'NOT_RECIPIENT' using errcode = '42501'; end if;
  if exists (select 1 from public.custody_acknowledgements a where a.event_id = ev.id) then
    raise exception 'ALREADY_ACKNOWLEDGED' using errcode = '23505';
  end if;
  if p_observed_seal_status is null then raise exception 'SEAL_STATUS_REQUIRED' using errcode = '22023'; end if;
  if p_condition_code is not null and not exists (
       select 1 from public.custody_condition_codes c where c.code = p_condition_code and c.active) then
    raise exception 'UNKNOWN_CONDITION_CODE' using errcode = '22023';
  end if;
  select * into s from public.samples where id = ev.sample_id for update;

  insert into public.custody_acknowledgements (event_id, actor_user_id, action, acknowledged_at, created_by, updated_by)
  values (ev.id, uid, 'ACKNOWLEDGED', now(), uid, uid);
  insert into public.custody_events (sample_id, event_type, from_user_id, to_user_id, to_location_id, seal_status,
                                     condition_code, event_at_utc, notes)
  values (s.id, 'RECEIPT_ACKNOWLEDGED', ev.from_user_id, uid, ev.to_location_id, p_observed_seal_status,
          p_condition_code, clock_timestamp(), p_notes)
  returning id into ack_id;

  mismatch := p_observed_seal_status is distinct from ev.seal_status;
  new_status := s.status;
  qid := null;
  if mismatch then
    insert into public.quality_events (type, sample_id, severity, status)
    values ('CUSTODY_NONCONFORMANCE', s.id, 'High', 'Open')
    returning id into qid;
    insert into public.custody_nonconformance_links (custody_event_id, quality_event_id, sample_id)
    values (ack_id, qid, s.id);
    if public.wf_sample_transition_allowed(s.status, 'On_Hold') then
      update public.samples set status = 'On_Hold' where id = s.id;
      new_status := 'On_Hold';
    else
      update public.samples set updated_at = now() where id = s.id;
    end if;
    perform public.wf_notify_qa('CUSTODY_NONCONFORMANCE', qid::text);
  else
    update public.samples set updated_at = now() where id = s.id;
  end if;

  perform public.wf_audit('CUSTODY_ACKNOWLEDGED', 'samples:' || s.id, p_notes,
    jsonb_build_object('handover_event', ev.id, 'ack_event', ack_id, 'observed_seal', p_observed_seal_status,
                       'expected_seal', ev.seal_status, 'condition_code', p_condition_code,
                       'nonconformance', mismatch, 'quality_event', qid, 'status', new_status), p_correlation);
  return jsonb_build_object('acknowledgement_event_id', ack_id, 'nonconformance', mismatch,
                            'quality_event_id', qid, 'sample_status', new_status);
end $$;

-- AT-31: correction is a new linked event; reason mandatory; QA only (review permission and QA role).
create or replace function public.wf_correct_custody_event(
  p_original_event_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare orig public.custody_events; uid uuid; cid uuid;
begin
  perform public.wf_require('review');
  perform public.wf_require_role(array['QA_OFFICER']);
  uid := public.current_app_user_id();
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  select * into orig from public.custody_events where id = p_original_event_id;
  if not found then raise exception 'NOT_FOUND:custody_event' using errcode = 'P0002'; end if;
  insert into public.custody_events (sample_id, event_type, from_user_id, to_user_id, from_location_id, to_location_id,
                                     seal_status, event_at_utc, notes)
  values (orig.sample_id, 'CORRECTION', uid, null, orig.from_location_id, orig.to_location_id,
          orig.seal_status, clock_timestamp(), 'CORRECTION of ' || orig.id || ': ' || p_reason)
  returning id into cid;
  insert into public.custody_event_corrections (original_event_id, correction_event_id, reason)
  values (orig.id, cid, p_reason);
  perform public.wf_audit('CUSTODY_CORRECTED', 'custody_events:' || orig.id, p_reason,
    jsonb_build_object('correction_event', cid), p_correlation);
  return jsonb_build_object('original_event_id', orig.id, 'correction_event_id', cid);
end $$;

-- Aliquot split. Spec: reception; analyst only for samples in their custody.
create or replace function public.wf_create_aliquot(
  p_parent_sample_id uuid, p_expected_version integer, p_quantity numeric, p_unit_code text,
  p_purpose text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; c public.sample_containers; child uuid; sno text; uid uuid;
begin
  s := public.wf_lock_sample(p_sample_id => p_parent_sample_id, p_expected_version => p_expected_version);
  perform public.wf_require('edit');
  uid := public.current_app_user_id();
  if not public.wf_has_role(array['RECEPTION_OFFICER']) then
    perform public.wf_require_role(array['ANALYST']);
    if (select cs.custodian from public.wf_custody_state(s.id) cs) is distinct from uid then
      raise exception 'NOT_CUSTODIAN' using errcode = '42501';
    end if;
  end if;
  if s.status not in ('Accepted', 'Registered') then
    raise exception 'ALIQUOT_NOT_ALLOWED:%', s.status using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'INVALID_QUANTITY' using errcode = '22023'; end if;
  select * into c from public.sample_containers where sample_id = s.id order by created_at limit 1 for update;
  if not found then raise exception 'NO_CONTAINER' using errcode = '22023'; end if;
  if not exists (select 1 from public.units_of_measure u where u.code = p_unit_code and u.id = c.unit_id) then
    raise exception 'UNIT_MISMATCH' using errcode = '22023';
  end if;
  if p_quantity > coalesce(c.quantity, 0) then raise exception 'INSUFFICIENT_QUANTITY' using errcode = '22023'; end if;

  update public.sample_containers set quantity = quantity - p_quantity where id = c.id;
  -- per-parent numbering; the parent row is locked FOR UPDATE above, so the count is race-free
  sno := s.sample_no || '-A' || lpad(((select count(*) from public.sample_aliquots a where a.parent_sample_id = s.id) + 1)::text, 2, '0');
  insert into public.samples (sample_no, request_id, type, product_id, batch_id, status)
  values (sno, s.request_id, s.type, s.product_id, s.batch_id, s.status)
  returning id into child;
  insert into public.sample_containers (sample_id, barcode, quantity, unit_id, seal_status)
  values (child, sno || '-C01', p_quantity, c.unit_id, c.seal_status);
  insert into public.sample_aliquots (parent_sample_id, child_sample_id, quantity, purpose)
  values (s.id, child, p_quantity, p_purpose);
  insert into public.custody_events (sample_id, event_type, from_user_id, to_user_id, event_at_utc, notes)
  values (child, 'ALIQUOT_CREATED', uid, null, clock_timestamp(), 'from ' || s.sample_no);
  update public.samples set updated_at = now() where id = s.id;
  perform public.wf_audit('ALIQUOT_CREATED', 'samples:' || s.id, p_purpose,
    jsonb_build_object('child_sample_id', child, 'child_sample_no', sno, 'quantity', p_quantity, 'unit', p_unit_code), p_correlation);
  return jsonb_build_object('child_sample_id', child, 'child_sample_no', sno);
end $$;

-- ---------------------------------------------------------------------------
-- 6. Evidence with SHA-256 (DEC-65). Spec: reception and QA only.
-- ---------------------------------------------------------------------------
create or replace function public.wf_attach_evidence(
  p_sample_id uuid, p_expected_version integer, p_title text, p_storage_key text, p_content_hash text,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid; did uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('edit');
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'QA_OFFICER']);
  uid := public.current_app_user_id();
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_HASH' using errcode = '22023';
  end if;
  if p_storage_key is null or p_storage_key not like ('evidence/' || s.id::text || '/%') then
    raise exception 'KEY_OUTSIDE_SAMPLE' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'sbdma-files' and o.name = p_storage_key) then
    raise exception 'OBJECT_NOT_FOUND' using errcode = 'P0002';
  end if;
  -- 'Effective' = in force; the only allowed status that fits a fixed, hashed record (ck_documents_status)
  insert into public.documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
  values ('EVIDENCE', p_title, 'v1', 'Effective', p_storage_key, p_content_hash, uid, uid)
  returning id into did;
  insert into public.sample_evidence_links (sample_id, document_id, created_by, updated_by)
  values (s.id, did, uid, uid);
  perform public.wf_audit('EVIDENCE_ATTACHED', 'samples:' || s.id, p_title,
    jsonb_build_object('document_id', did, 'content_hash', p_content_hash), p_correlation);
  return jsonb_build_object('document_id', did, 'sample_id', s.id, 'content_hash', p_content_hash);
end $$;

-- Storage: private bucket sbdma-files. Evidence keys only. Insert: reception or QA. Select: view.
drop policy if exists sbdma_evidence_insert on storage.objects;
create policy sbdma_evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'sbdma-files' and name like 'evidence/%'
              and public.wf_has_role(array['RECEPTION_OFFICER', 'QA_OFFICER']));
drop policy if exists sbdma_evidence_select on storage.objects;
create policy sbdma_evidence_select on storage.objects for select to authenticated
  using (bucket_id = 'sbdma-files' and name like 'evidence/%' and public.has_perm('view'));

-- ---------------------------------------------------------------------------
-- 7. Requests: create (Draft) and submit (Draft -> Submitted). Spec: reception only.
-- ---------------------------------------------------------------------------
create or replace function public.wf_create_request(
  p_requester_id uuid, p_reason text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; rid uuid; rno text;
begin
  perform public.wf_require('create');
  perform public.wf_require_role(array['RECEPTION_OFFICER']);
  uid := public.current_app_user_id();
  if not exists (select 1 from public.requesters r where r.id = p_requester_id) then
    raise exception 'NOT_FOUND:requester' using errcode = 'P0002';
  end if;
  rno := 'REQ-' || to_char(now() at time zone 'UTC', 'YYYY') || '-' || lpad(nextval('public.seq_request_no')::text, 5, '0');
  insert into public.test_requests (request_no, requester_id, reason, status, created_by, updated_by)
  values (rno, p_requester_id, p_reason, 'Draft', uid, uid)
  returning id into rid;
  perform public.wf_audit('REQUEST_CREATED', 'test_requests:' || rid, p_reason,
    jsonb_build_object('request_no', rno, 'status', 'Draft'), p_correlation);
  return jsonb_build_object('request_id', rid, 'request_no', rno, 'status', 'Draft');
end $$;

create or replace function public.wf_submit_request(
  p_request_id uuid, p_expected_version integer, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.test_requests;
begin
  if p_expected_version is null then raise exception 'VERSION_REQUIRED' using errcode = '22023'; end if;
  select * into r from public.test_requests where id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND:request' using errcode = 'P0002'; end if;
  if r.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = '40001'; end if;
  perform public.wf_require('create');
  perform public.wf_require_role(array['RECEPTION_OFFICER']);
  if r.status is distinct from 'Draft' then
    raise exception 'ILLEGAL_TRANSITION:%->Submitted', r.status using errcode = '22023';
  end if;
  update public.test_requests set status = 'Submitted' where id = r.id;
  perform public.wf_audit('REQUEST_SUBMITTED', 'test_requests:' || r.id, null,
    jsonb_build_object('request_no', r.request_no, 'from', 'Draft', 'to', 'Submitted'), p_correlation);
  return jsonb_build_object('request_id', r.id, 'status', 'Submitted');
end $$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array['wf_notify_qa(text,text)', 'wf_require_role(text[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  execute 'revoke all on function public.wf_has_role(text[]) from public, anon';
  execute 'grant execute on function public.wf_has_role(text[]) to authenticated';
  foreach f in array array[
    'wf_attach_evidence(uuid,integer,text,text,text,uuid)',
    'wf_create_request(uuid,text,uuid)',
    'wf_submit_request(uuid,integer,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
