-- Migration 0053 (Wave 6, Station 6A, DEC-101/DEC-102). Cumulative; 0001-0052 are not modified.
-- Scope: M20 offline work and sync, screens PG-OFF-STATUS, -CACHE, -DRAFTS, -QUEUE, -CONFLICTS, -FAILED, -HISTORY, -POLICY.
-- No new tables. No direct grants (DEC-67). EXECUTE to authenticated only.
-- Every M20 write calls wf6_offline_operation_gate first (DEC-102). A prohibited operation is refused with
-- OFFLINE_OPERATION_PROHIBITED and the refusal is logged in sync_audit_events in the same transaction,
-- because the gate returns the code and does not raise.
-- Refusals are returned as jsonb {"status": "<CODE>"}. Invalid input and missing roles raise (SQLSTATE 22023 / 42501).

-- Audit and no-delete triggers on the M20 tables written by these functions.
-- sync_audit_events is not covered: it already has trg_append_only, and auditing an audit table would recurse.
do $$
declare t text;
begin
  foreach t in array array['offline_policy_rules','sync_devices','sync_queue_items','sync_conflicts'] loop
    execute format('drop trigger if exists trg_w6_audit on public.%I', t);
    execute format('create trigger trg_w6_audit after insert or update on public.%I for each row execute function public.audit_row_change()', t);
    execute format('drop trigger if exists trg_w6_no_delete on public.%I', t);
    execute format('create trigger trg_w6_no_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', t);
  end loop;
end $$;

-- Helpers -------------------------------------------------------------------
create or replace function public.w6_is_own_device(p_device_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sync_devices d where d.id = p_device_id and d.user_id = public.current_app_user_id());
$$;

create or replace function public.w6_is_own_queue_item(p_queue_item_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sync_queue_items q join public.sync_devices d on d.id = q.device_id
                 where q.id = p_queue_item_id and d.user_id = public.current_app_user_id());
$$;

create or replace function public.w6_is_own_conflict(p_conflict_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sync_conflicts c join public.sync_queue_items q on q.id = c.queue_item_id
                 join public.sync_devices d on d.id = q.device_id
                 where c.id = p_conflict_id and d.user_id = public.current_app_user_id());
$$;

-- PG-OFF-POLICY -------------------------------------------------------------
create or replace function public.wf6_off_list_policy()
returns setof public.offline_policy_rules language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','LAB_DIRECTOR','AUDITOR']);
  return query select p.* from public.offline_policy_rules p order by p.operation, p.created_at;
end $$;

-- Policy writes are QA_OFFICER only (activation by QA, per PG-OFF-POLICY). A prohibited operation cannot be set offline.
create or replace function public.wf6_off_set_policy_rule(p_role_code text, p_operation text, p_data_class text, p_offline_mode text, p_max_age integer, p_wipe_on_logout boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_role uuid; v_id uuid; v_op text := upper(btrim(coalesce(p_operation, '')));
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select r.id into v_role from public.roles r where r.code = p_role_code;
  if v_role is null then raise exception 'ROLE_UNKNOWN' using errcode = '22023'; end if;
  if length(v_op) = 0 then raise exception 'OPERATION_REQUIRED' using errcode = '22023'; end if;
  if p_offline_mode not in ('DISABLED','READ_CACHE','DRAFT_ONLY') then raise exception 'INVALID_OFFLINE_MODE' using errcode = '22023'; end if;
  if p_max_age is null or p_max_age < 1 then raise exception 'INVALID_MAX_AGE' using errcode = '22023'; end if;
  if p_offline_mode <> 'DISABLED' and exists (
       select 1 from public.system_settings s, jsonb_array_elements_text(s.value_jsonb -> 'prohibited') x
       where s.setting_key = 'offline.prohibited_operations' and x = v_op) then
    raise exception 'PROHIBITED_OPERATION_CANNOT_BE_OFFLINE' using errcode = '42501';
  end if;
  select p.id into v_id from public.offline_policy_rules p where p.role_id = v_role and p.operation = v_op;
  if v_id is null then
    insert into public.offline_policy_rules (role_id, operation, data_class, offline_mode, max_age, wipe_on_logout)
    values (v_role, v_op, p_data_class, p_offline_mode, p_max_age, coalesce(p_wipe_on_logout, true))
    returning id into v_id;
  else
    update public.offline_policy_rules
       set data_class = p_data_class, offline_mode = p_offline_mode, max_age = p_max_age,
           wipe_on_logout = coalesce(p_wipe_on_logout, true)
     where id = v_id;
  end if;
  return v_id;
end $$;

-- PG-OFF-STATUS -------------------------------------------------------------
create or replace function public.wf6_off_register_device(p_device_fingerprint text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_user uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if v_user is null then raise exception 'USER_NOT_PROVISIONED' using errcode = '42501'; end if;
  if p_device_fingerprint is null or length(btrim(p_device_fingerprint)) < 8 then
    raise exception 'DEVICE_FINGERPRINT_INVALID' using errcode = '22023';
  end if;
  insert into public.sync_devices (user_id, device_fingerprint, registered_at, last_seen_at, status)
  values (v_user, btrim(p_device_fingerprint), now(), now(), 'ACTIVE')
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_off_list_my_devices()
returns table (device_id uuid, device_fingerprint text, device_status text, registered_at timestamptz, last_seen_at timestamptz, revoked_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  return query select d.id, d.device_fingerprint, d.status, d.registered_at, d.last_seen_at, d.revoked_at
    from public.sync_devices d where d.user_id = public.current_app_user_id()
    order by d.registered_at desc nulls last;
end $$;

-- Revocation: SUPER_ADMIN or QA_OFFICER (PG-OFF-STATUS). Recorded in sync_audit_events.
create or replace function public.wf6_off_revoke_device(p_device_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_actor text;
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER']);
  if not exists (select 1 from public.sync_devices d where d.id = p_device_id) then
    raise exception 'DEVICE_NOT_FOUND' using errcode = 'P0002';
  end if;
  select u.username into v_actor from public.users u where u.id = public.current_app_user_id();
  update public.sync_devices set status = 'REVOKED', revoked_at = now() where id = p_device_id;
  insert into public.sync_audit_events (device_id, event_type, details_ref)
  values (p_device_id, 'DEVICE_REVOKED', 'by=' || coalesce(v_actor, 'UNKNOWN'));
end $$;

-- PG-OFF-CACHE: what may be cached for the caller's own roles (ANALYST and RECEPTION_OFFICER only).
create or replace function public.wf6_off_cache_eligibility()
returns table (operation text, data_class text, offline_mode text, max_age integer)
language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['ANALYST','RECEPTION_OFFICER']);
  return query select p.operation, p.data_class, p.offline_mode, p.max_age
    from public.offline_policy_rules p
    join public.user_roles ur on ur.role_id = p.role_id and ur.user_id = public.current_app_user_id()
    where p.offline_mode <> 'DISABLED'
    order by p.operation;
end $$;

-- PG-OFF-DRAFTS and PG-OFF-QUEUE entry point. Gate first; refusal codes are returned, nothing is written on refusal.
create or replace function public.wf6_off_enqueue(p_device_id uuid, p_entity_type text, p_entity_id text, p_operation text, p_payload_ref text, p_idempotency_key text, p_client_version text, p_offline boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_op text := upper(btrim(coalesce(p_operation, ''))); v_gate text; v_id uuid;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if length(v_op) = 0 or p_entity_type is null or p_entity_id is null or p_idempotency_key is null or length(btrim(p_idempotency_key)) < 8 then
    raise exception 'QUEUE_ITEM_FIELDS_REQUIRED' using errcode = '22023';
  end if;
  if not public.w6_is_own_device(p_device_id) then return jsonb_build_object('status', 'DEVICE_NOT_OWNED'); end if;
  if exists (select 1 from public.sync_devices d where d.id = p_device_id and d.status is distinct from 'ACTIVE') then
    return jsonb_build_object('status', 'DEVICE_NOT_ACTIVE');
  end if;
  v_gate := public.wf6_offline_operation_gate(v_op, coalesce(p_offline, false));
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  if not exists (select 1 from public.offline_policy_rules p
                 join public.user_roles ur on ur.role_id = p.role_id and ur.user_id = public.current_app_user_id()
                 where p.operation = v_op and p.offline_mode <> 'DISABLED') then
    return jsonb_build_object('status', 'OFFLINE_POLICY_NOT_ALLOWED');
  end if;
  select q.id into v_id from public.sync_queue_items q where q.device_id = p_device_id and q.idempotency_key = p_idempotency_key;
  if v_id is not null then return jsonb_build_object('status', 'DUPLICATE', 'queue_item_id', v_id); end if;
  insert into public.sync_queue_items (device_id, entity_type, entity_id, operation, payload_ref, idempotency_key, client_version, queued_at, retry_count, status)
  values (p_device_id, p_entity_type, p_entity_id, v_op, p_payload_ref, p_idempotency_key, p_client_version, now(), 0, 'QUEUED')
  returning id into v_id;
  return jsonb_build_object('status', 'QUEUED', 'queue_item_id', v_id);
end $$;

-- PG-OFF-QUEUE and PG-OFF-FAILED reads. Owner sees own devices; SUPER_ADMIN, QA_OFFICER and AUDITOR see all.
create or replace function public.wf6_off_list_queue(p_device_id uuid default null, p_status text default null, p_limit integer default 100)
returns setof public.sync_queue_items language plpgsql security definer set search_path = public as $$
declare v_all boolean;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  v_all := public.wf_has_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select q.* from public.sync_queue_items q join public.sync_devices d on d.id = q.device_id
    where (v_all or d.user_id = public.current_app_user_id())
      and (p_device_id is null or q.device_id = p_device_id)
      and (p_status is null or q.status = p_status)
    order by q.queued_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- Sync outcome reported by the owning device. Gate runs with offline = true (sync is the reconciliation of offline work).
create or replace function public.wf6_off_record_sync_result(p_queue_item_id uuid, p_outcome text, p_detail text, p_server_version text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare qi record; v_gate text; v_conf uuid;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if p_outcome not in ('SYNCED','FAILED_TRANSIENT','CONFLICT') then raise exception 'INVALID_SYNC_OUTCOME' using errcode = '22023'; end if;
  select * into qi from public.sync_queue_items where id = p_queue_item_id for update;
  if not found then return jsonb_build_object('status', 'QUEUE_ITEM_NOT_FOUND'); end if;
  if not (public.w6_is_own_queue_item(p_queue_item_id) or public.wf_has_role(array['SUPER_ADMIN'])) then
    return jsonb_build_object('status', 'NOT_OWNER');
  end if;
  if qi.status not in ('QUEUED','FAILED') then return jsonb_build_object('status', 'NOT_SYNCABLE', 'current', qi.status); end if;
  v_gate := public.wf6_offline_operation_gate(qi.operation, true);
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  if p_outcome = 'SYNCED' then
    update public.sync_queue_items set status = 'SYNCED' where id = p_queue_item_id;
  elsif p_outcome = 'FAILED_TRANSIENT' then
    update public.sync_queue_items set status = 'FAILED', retry_count = retry_count + 1 where id = p_queue_item_id;
  else
    update public.sync_queue_items set status = 'CONFLICT' where id = p_queue_item_id;
    insert into public.sync_conflicts (queue_item_id, server_version, client_version, conflict_type, resolution_status)
    values (p_queue_item_id, p_server_version, qi.client_version, coalesce(left(p_detail, 120), 'UNSPECIFIED'), 'OPEN')
    returning id into v_conf;
  end if;
  insert into public.sync_audit_events (device_id, queue_item_id, event_type, details_ref)
  values (qi.device_id, p_queue_item_id, 'SYNC_' || p_outcome, left(coalesce(p_detail, ''), 500));
  return jsonb_build_object('status', p_outcome, 'conflict_id', v_conf);
end $$;

-- Retry of a failed item by its owner. Maximum 5 retries (retry_count).
create or replace function public.wf6_off_retry_failed(p_queue_item_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare qi record; v_gate text;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  select * into qi from public.sync_queue_items where id = p_queue_item_id for update;
  if not found then return jsonb_build_object('status', 'QUEUE_ITEM_NOT_FOUND'); end if;
  if not (public.w6_is_own_queue_item(p_queue_item_id) or public.wf_has_role(array['SUPER_ADMIN'])) then
    return jsonb_build_object('status', 'NOT_OWNER');
  end if;
  if qi.status <> 'FAILED' then return jsonb_build_object('status', 'NOT_FAILED'); end if;
  if qi.retry_count >= 5 then return jsonb_build_object('status', 'RETRY_LIMIT_REACHED'); end if;
  v_gate := public.wf6_offline_operation_gate(qi.operation, true);
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  update public.sync_queue_items set status = 'QUEUED' where id = p_queue_item_id;
  insert into public.sync_audit_events (device_id, queue_item_id, event_type, details_ref)
  values (qi.device_id, p_queue_item_id, 'SYNC_RETRY_REQUESTED', 'retry=' || (qi.retry_count));
  return jsonb_build_object('status', 'QUEUED');
end $$;

-- PG-OFF-CONFLICTS reads: owner, DEPT_MANAGER, QA_OFFICER, AUDITOR, SUPER_ADMIN.
create or replace function public.wf6_off_list_conflicts(p_status text default null, p_limit integer default 100)
returns setof public.sync_conflicts language plpgsql security definer set search_path = public as $$
declare v_all boolean;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  v_all := public.wf_has_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR','DEPT_MANAGER']);
  return query select c.* from public.sync_conflicts c
    join public.sync_queue_items q on q.id = c.queue_item_id
    join public.sync_devices d on d.id = q.device_id
    where (v_all or d.user_id = public.current_app_user_id())
      and (p_status is null or c.resolution_status = p_status)
    order by c.created_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- Owner proposes a resolution. Stored as PROPOSED with the proposer recorded in the audit trail.
create or replace function public.wf6_off_propose_conflict_resolution(p_conflict_id uuid, p_resolution text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; v_user text; v_gate text; v_op text;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if p_resolution not in ('KEEP_SERVER','KEEP_CLIENT','MERGE_MANUAL') then raise exception 'INVALID_RESOLUTION' using errcode = '22023'; end if;
  select * into c from public.sync_conflicts where id = p_conflict_id for update;
  if not found then return jsonb_build_object('status', 'CONFLICT_NOT_FOUND'); end if;
  if not public.w6_is_own_conflict(p_conflict_id) then return jsonb_build_object('status', 'NOT_OWNER'); end if;
  if c.resolution_status <> 'OPEN' then return jsonb_build_object('status', 'CONFLICT_NOT_OPEN'); end if;
  select q.operation into v_op from public.sync_queue_items q where q.id = c.queue_item_id;
  v_gate := public.wf6_offline_operation_gate(v_op, true);
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  select u.username into v_user from public.users u where u.id = public.current_app_user_id();
  update public.sync_conflicts set resolution_status = 'PROPOSED', resolved_by = coalesce(v_user, 'UNKNOWN') where id = p_conflict_id;
  insert into public.sync_audit_events (device_id, queue_item_id, event_type, details_ref)
  select q.device_id, q.id, 'CONFLICT_PROPOSED', p_resolution || '|by=' || coalesce(v_user, 'UNKNOWN')
    from public.sync_queue_items q where q.id = c.queue_item_id;
  return jsonb_build_object('status', 'PROPOSED');
end $$;

-- DEPT_MANAGER or QA_OFFICER decides. Proposer cannot decide (SoD, checked against the audit trail).
-- APPROVED returns the queue item to QUEUED. REJECTED returns the conflict to OPEN for a new proposal.
create or replace function public.wf6_off_decide_conflict(p_conflict_id uuid, p_decision text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; v_user text; v_proposal text; v_proposer text; v_op text; v_gate text;
begin
  perform public.wf_require_role(array['DEPT_MANAGER','QA_OFFICER']);
  if p_decision not in ('APPROVED','REJECTED') then raise exception 'INVALID_DECISION' using errcode = '22023'; end if;
  select * into c from public.sync_conflicts where id = p_conflict_id for update;
  if not found then return jsonb_build_object('status', 'CONFLICT_NOT_FOUND'); end if;
  if c.resolution_status <> 'PROPOSED' then return jsonb_build_object('status', 'CONFLICT_NOT_PROPOSED'); end if;
  select e.details_ref into v_proposal from public.sync_audit_events e
   where e.queue_item_id = c.queue_item_id and e.event_type = 'CONFLICT_PROPOSED'
   order by e.occurred_at desc nulls last, e.created_at desc limit 1;
  v_proposer := substring(coalesce(v_proposal, '') from '\|by=(.*)$');
  select u.username into v_user from public.users u where u.id = public.current_app_user_id();
  if v_user is not null and lower(v_user) = lower(coalesce(v_proposer, '')) then
    return jsonb_build_object('status', 'SELF_APPROVAL_FORBIDDEN');
  end if;
  if p_decision = 'APPROVED' then
    select q.operation into v_op from public.sync_queue_items q where q.id = c.queue_item_id;
    v_gate := public.wf6_offline_operation_gate(v_op, true);
    if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
    update public.sync_queue_items set status = 'QUEUED' where id = c.queue_item_id;
    update public.sync_conflicts set resolution_status = 'APPROVED', resolved_by = coalesce(v_user, 'UNKNOWN'), resolved_at = now() where id = p_conflict_id;
  else
    update public.sync_conflicts set resolution_status = 'OPEN', resolved_by = coalesce(v_user, 'UNKNOWN'), resolved_at = now() where id = p_conflict_id;
  end if;
  insert into public.sync_audit_events (device_id, queue_item_id, event_type, details_ref)
  select q.device_id, q.id, 'CONFLICT_' || p_decision, coalesce(v_proposal, '') || '|decided_by=' || coalesce(v_user, 'UNKNOWN')
    from public.sync_queue_items q where q.id = c.queue_item_id;
  return jsonb_build_object('status', p_decision);
end $$;

-- PG-OFF-HISTORY: owner sees own device history; SUPER_ADMIN, QA_OFFICER and AUDITOR see all.
create or replace function public.wf6_off_list_history(p_device_id uuid default null, p_limit integer default 100)
returns setof public.sync_audit_events language plpgsql security definer set search_path = public as $$
declare v_all boolean;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  v_all := public.wf_has_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select e.* from public.sync_audit_events e left join public.sync_devices d on d.id = e.device_id
    where (v_all or d.user_id = public.current_app_user_id())
      and (p_device_id is null or e.device_id = p_device_id)
    order by e.occurred_at desc nulls last, e.created_at desc
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- Grants (DEC-67): no direct table grants; EXECUTE to authenticated only.
do $$
declare f text;
begin
  foreach f in array array[
    'public.w6_is_own_device(uuid)', 'public.w6_is_own_queue_item(uuid)', 'public.w6_is_own_conflict(uuid)',
    'public.wf6_off_list_policy()',
    'public.wf6_off_set_policy_rule(text,text,text,text,integer,boolean)',
    'public.wf6_off_register_device(text)', 'public.wf6_off_list_my_devices()', 'public.wf6_off_revoke_device(uuid)',
    'public.wf6_off_cache_eligibility()',
    'public.wf6_off_enqueue(uuid,text,text,text,text,text,text,boolean)',
    'public.wf6_off_list_queue(uuid,text,integer)',
    'public.wf6_off_record_sync_result(uuid,text,text,text)',
    'public.wf6_off_retry_failed(uuid)',
    'public.wf6_off_list_conflicts(text,integer)',
    'public.wf6_off_propose_conflict_resolution(uuid,text)',
    'public.wf6_off_decide_conflict(uuid,text)',
    'public.wf6_off_list_history(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

revoke all on table public.offline_policy_rules, public.sync_devices, public.sync_queue_items, public.sync_conflicts, public.sync_audit_events from public, anon, authenticated;
