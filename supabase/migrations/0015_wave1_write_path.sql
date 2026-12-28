-- 0015 Wave 1 write path (DEC-64, Full System Build, Station 1A).
-- Additive only: new sequences, helper functions, RPCs and two append-only link tables.
-- Does not alter any object or row created by 0001..0014.
--
-- Rules implemented here (sources: PAGE_SPEC_MASTER_APPROVED_173.csv for PG-SMP-INTAKE, PG-SMP-ACCESSION,
-- PG-SMP-REJECT, PG-SMP-COC; OQ_AT01_34_MASTER.csv for AT-01, AT-02, AT-30, AT-31, AT-32; MBS §15.4 for states):
--  * every write goes through a SECURITY DEFINER RPC that checks has_perm() first (server-side RBAC, AT-13, AT-33);
--  * optimistic locking on samples via version (SQLSTATE 40001 = HTTP 409 at the API layer);
--  * every write writes one audit_events row in the same transaction (BR-12); correlation id is kept in audit_events.reason
--    because audit_events has no correlation column and DEC-14 forbids changing that table;
--  * custody_events and custody_acknowledgements stay append-only (trg_append_only, unchanged);
--  * no invented value lists: custody condition codes stay free text until the lab supplies them (F5 / lab item).
-- Not in this migration: notifications, documents with SHA-256 evidence, blinding of requester data (done in the API layer).

create sequence if not exists public.seq_sample_no;
create sequence if not exists public.seq_request_no;
-- (seq_aliquot_no created in the first apply is no longer used; aliquot suffixes are per parent)

-- ---------------------------------------------------------------------------
-- 1. Append-only link tables (AT-31 correction link, AT-32 quality link)
-- ---------------------------------------------------------------------------
create table if not exists public.custody_event_corrections (
  id uuid primary key default gen_random_uuid(),
  original_event_id uuid not null references public.custody_events(id),
  correction_event_id uuid not null references public.custody_events(id),
  reason text not null check (length(btrim(reason)) > 0),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  constraint custody_correction_not_self check (original_event_id <> correction_event_id)
);

create table if not exists public.custody_nonconformance_links (
  id uuid primary key default gen_random_uuid(),
  custody_event_id uuid not null references public.custody_events(id),
  quality_event_id uuid not null references public.quality_events(id),
  sample_id uuid not null references public.samples(id),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

drop trigger if exists trg_append_only on public.custody_event_corrections;
create trigger trg_append_only before update or delete on public.custody_event_corrections
  for each row execute function public.forbid_mutation();
drop trigger if exists trg_append_only on public.custody_nonconformance_links;
create trigger trg_append_only before update or delete on public.custody_nonconformance_links
  for each row execute function public.forbid_mutation();

alter table public.custody_event_corrections enable row level security;
alter table public.custody_nonconformance_links enable row level security;
drop policy if exists custody_event_corrections_read on public.custody_event_corrections;
create policy custody_event_corrections_read on public.custody_event_corrections
  for select to authenticated using (public.has_perm('view'));
drop policy if exists custody_nonconformance_links_read on public.custody_nonconformance_links;
create policy custody_nonconformance_links_read on public.custody_nonconformance_links
  for select to authenticated using (public.has_perm('view'));
revoke insert, update, delete on public.custody_event_corrections from anon, authenticated;
revoke insert, update, delete on public.custody_nonconformance_links from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Helpers (not callable by anon or authenticated)
-- ---------------------------------------------------------------------------
create or replace function public.wf_require(p_perm text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  if not public.has_perm(p_perm) then
    raise exception 'FORBIDDEN:%', p_perm using errcode = '42501';
  end if;
end $$;

create or replace function public.wf_audit(p_action text, p_entity text, p_reason text, p_after jsonb, p_corr uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.current_app_user_id();
begin
  insert into public.audit_events (actor, action, entity, after_hash, reason, occurred_at, created_by, updated_by)
  values (
    coalesce((select u.username from public.users u where u.id = uid), 'system'),
    p_action,
    p_entity,
    encode(sha256(convert_to(coalesce(p_after::text, ''), 'UTF8')), 'hex'),
    'corr=' || coalesce(p_corr::text, 'none') || coalesce(' | ' || nullif(btrim(coalesce(p_reason, '')), ''), ''),
    now(), uid, uid);
end $$;

-- Locks the sample row and enforces optimistic locking. Raises 40001 on a stale version.
create or replace function public.wf_lock_sample(p_sample_id uuid, p_expected_version integer)
returns public.samples language plpgsql security definer set search_path = public as $$
declare r public.samples;
begin
  if p_expected_version is null then
    raise exception 'VERSION_REQUIRED' using errcode = '22023';
  end if;
  select * into r from public.samples where id = p_sample_id for update;
  if not found then
    raise exception 'NOT_FOUND:sample' using errcode = 'P0002';
  end if;
  if r.version <> p_expected_version then
    raise exception 'VERSION_CONFLICT' using errcode = '40001';
  end if;
  return r;
end $$;

-- Sample lifecycle transitions allowed in Wave 1 (subset of MBS §15.4; every other move is refused).
create or replace function public.wf_sample_transition_allowed(p_from text, p_to text)
returns boolean language sql immutable as $$
  select case
    when p_from = 'Received' and p_to in ('Under_Accession', 'On_Hold') then true
    when p_from = 'Under_Accession' and p_to in ('Accepted', 'Rejected', 'On_Hold') then true
    when p_from = 'On_Hold' and p_to in ('Under_Accession', 'Rejected') then true
    when p_from = 'Accepted' and p_to in ('Registered', 'On_Hold') then true
    when p_from = 'Registered' and p_to = 'On_Hold' then true
    else false
  end
$$;

-- Mandatory-field and batch checks before acceptance (PG-SMP-ACCESSION; BR-02 expired batch blocks).
create or replace function public.wf_accept_blockers(p_sample_id uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(x order by x), '{}'::text[]) from (
    select 'type' as x from public.samples s where s.id = p_sample_id and s.type is null
    union all select 'product_id' from public.samples s where s.id = p_sample_id and s.product_id is null
    union all select 'batch_id' from public.samples s where s.id = p_sample_id and s.batch_id is null
    union all select 'request_id' from public.samples s where s.id = p_sample_id and s.request_id is null
    union all select 'valid_container' from public.samples s where s.id = p_sample_id and not exists (
      select 1 from public.sample_containers c
      where c.sample_id = s.id and coalesce(c.quantity, 0) > 0 and c.seal_status = 'Seal_Intact')
    union all select 'batch_expired' from public.samples s
      join public.batches b on b.id = s.batch_id
      where s.id = p_sample_id and b.expiry_date < current_date
  ) q
$$;

-- Latest custodian of a sample: the recipient of the latest RECEIVED / RECEIPT_ACKNOWLEDGED event,
-- and whether a HANDOVER is still waiting for acknowledgement.
create or replace function public.wf_custody_state(p_sample_id uuid, out custodian uuid, out pending_handover_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare last_ev public.custody_events;
begin
  select * into last_ev from public.custody_events
   where sample_id = p_sample_id and event_type in ('RECEIVED', 'HANDOVER', 'RECEIPT_ACKNOWLEDGED')
   order by event_at_utc desc, created_at desc, id desc limit 1;
  if not found then
    custodian := null; pending_handover_id := null; return;
  end if;
  if last_ev.event_type = 'HANDOVER' then
    custodian := last_ev.from_user_id; pending_handover_id := last_ev.id;
  else
    custodian := last_ev.to_user_id; pending_handover_id := null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. RPCs (callable by authenticated only)
-- ---------------------------------------------------------------------------

-- AT-01: receive a sample against an open request (PG-SMP-INTAKE)
create or replace function public.wf_receive_sample(
  p_request_id uuid, p_type text, p_product_id uuid, p_batch_id uuid,
  p_quantity numeric, p_unit_code text, p_seal_status text, p_location_id uuid,
  p_duplicate_justification text default null, p_notes text default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; req public.test_requests; sid uuid; sno text; dup int; unit_id_v uuid;
begin
  perform public.wf_require('create');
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

-- AT-02: accession decisions (Received/Under_Accession -> Under_Accession, Accepted, Rejected, On_Hold, Registered)
create or replace function public.wf_set_sample_status(
  p_sample_id uuid, p_expected_version integer, p_to text, p_reason text default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; blockers text[]; perm text;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  if not public.wf_sample_transition_allowed(s.status, p_to) then
    raise exception 'ILLEGAL_TRANSITION:%->%', s.status, p_to using errcode = '22023';
  end if;
  perm := case when s.status = 'On_Hold' then 'review' else 'edit' end;
  perform public.wf_require(perm);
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
  return jsonb_build_object('sample_id', s.id, 'status', p_to);
end $$;

-- Storage movement (PG-SMP-MOVEMENT / PG-SMP-LOCATIONS)
create or replace function public.wf_move_sample(
  p_sample_id uuid, p_expected_version integer, p_to_location_id uuid, p_reason text,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid; to_code text; from_code text; from_loc uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('edit');
  uid := public.current_app_user_id();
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

-- AT-30: handover by the active custodian (recipient must differ; no handover while one is pending)
create or replace function public.wf_handover_custody(
  p_sample_id uuid, p_expected_version integer, p_to_user_id uuid, p_to_location_id uuid,
  p_seal_status text, p_notes text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid; cust uuid; pend uuid; eid uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('edit');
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

-- AT-30 / AT-32: recipient acknowledges. A seal mismatch opens a quality event, links it, and puts the sample On_Hold.
create or replace function public.wf_acknowledge_custody(
  p_handover_event_id uuid, p_observed_seal_status text, p_condition_code text default null,
  p_notes text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare ev public.custody_events; s public.samples; uid uuid; ack_id uuid; qid uuid;
        mismatch boolean; new_status text;
begin
  perform public.wf_require('view');
  uid := public.current_app_user_id();
  select * into ev from public.custody_events where id = p_handover_event_id;
  if not found then raise exception 'NOT_FOUND:handover' using errcode = 'P0002'; end if;
  if ev.event_type <> 'HANDOVER' then raise exception 'NOT_A_HANDOVER' using errcode = '22023'; end if;
  if ev.to_user_id is distinct from uid then raise exception 'NOT_RECIPIENT' using errcode = '42501'; end if;
  if exists (select 1 from public.custody_acknowledgements a where a.event_id = ev.id) then
    raise exception 'ALREADY_ACKNOWLEDGED' using errcode = '23505';
  end if;
  if p_observed_seal_status is null then raise exception 'SEAL_STATUS_REQUIRED' using errcode = '22023'; end if;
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
  else
    update public.samples set updated_at = now() where id = s.id;
  end if;

  perform public.wf_audit('CUSTODY_ACKNOWLEDGED', 'samples:' || s.id, p_notes,
    jsonb_build_object('handover_event', ev.id, 'ack_event', ack_id, 'observed_seal', p_observed_seal_status,
                       'expected_seal', ev.seal_status, 'nonconformance', mismatch, 'quality_event', qid,
                       'status', new_status), p_correlation);
  return jsonb_build_object('acknowledgement_event_id', ack_id, 'nonconformance', mismatch,
                            'quality_event_id', qid, 'sample_status', new_status);
end $$;

-- AT-31: correction is a new linked event; the original is never changed
create or replace function public.wf_correct_custody_event(
  p_original_event_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare orig public.custody_events; uid uuid; cid uuid;
begin
  perform public.wf_require('review');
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

-- Aliquot split from an accepted or registered sample (PG-SMP-ALIQUOTS)
create or replace function public.wf_create_aliquot(
  p_parent_sample_id uuid, p_expected_version integer, p_quantity numeric, p_unit_code text,
  p_purpose text default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; c public.sample_containers; child uuid; sno text; uid uuid;
begin
  s := public.wf_lock_sample(p_sample_id => p_parent_sample_id, p_expected_version => p_expected_version);
  perform public.wf_require('edit');
  uid := public.current_app_user_id();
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
-- 4. Grants: helpers closed to everyone; RPCs open to authenticated only
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'wf_require(text)', 'wf_audit(text,text,text,jsonb,uuid)', 'wf_lock_sample(uuid,integer)',
    'wf_sample_transition_allowed(text,text)', 'wf_accept_blockers(uuid)', 'wf_custody_state(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'wf_receive_sample(uuid,text,uuid,uuid,numeric,text,text,uuid,text,text,uuid)',
    'wf_set_sample_status(uuid,integer,text,text,uuid)',
    'wf_move_sample(uuid,integer,uuid,text,uuid)',
    'wf_handover_custody(uuid,integer,uuid,uuid,text,text,uuid)',
    'wf_acknowledge_custody(uuid,text,text,text,uuid)',
    'wf_correct_custody_event(uuid,text,uuid)',
    'wf_create_aliquot(uuid,integer,numeric,text,text,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
