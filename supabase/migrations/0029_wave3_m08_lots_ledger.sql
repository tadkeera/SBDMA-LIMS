-- 0029 Wave 3, Station 3A, M08 (DEC-74, GAP-11 minimum rules, PROVISIONAL pending lab). Additive only.
-- Minimum inventory rules (owner decision, DEC-74 item 4):
--  a. The ledger (inventory_transactions) is append-only: no delete path, no update path (DEC-09).
--  b. Operations: IN (receipt), OUT (issue), DISPOSE (disposal). DISPOSE and any adjustment need a reason.
--  c. A lot in Quarantine, On_Hold, Expired, Depleted or Disposed cannot be issued (OUT). An expired lot cannot
--     be issued or received, but it can be disposed.
--  d. Server-side balance check: OUT or DISPOSE above the lot balance is refused (INSUFFICIENT_BALANCE).
--  e. Balance = sum(IN) - sum(OUT) - sum(DISPOSE) per lot. No stored balance column that could drift.
-- Status vocabulary: the existing reagent_lots CHECK (Quarantine, Released, In_Use, On_Hold, Expired, Depleted,
-- Disposed). Owner wording "Quarantined" maps to the existing value "Quarantine".
-- Business refusals return {ok:false, code} and write an audit row (a raised exception would roll the audit back).

-- ---------------------------------------------------------------------------
-- 0. Schema additions
-- ---------------------------------------------------------------------------
alter table public.standard_lots add column if not exists status text not null default 'Quarantine';
alter table public.standard_lots drop constraint if exists ck_standard_lots_status;
alter table public.standard_lots add constraint ck_standard_lots_status
  check (status in ('Quarantine', 'Released', 'On_Hold', 'Expired', 'Depleted', 'Disposed'));

alter table public.inventory_transactions add column if not exists reagent_lot_id uuid references public.reagent_lots(id) on delete restrict;
alter table public.inventory_transactions add column if not exists standard_lot_id uuid references public.standard_lots(id) on delete restrict;
alter table public.inventory_transactions add column if not exists direction text;
alter table public.inventory_transactions add column if not exists reason text;
alter table public.inventory_transactions drop constraint if exists ck_inv_txn_direction;
alter table public.inventory_transactions add constraint ck_inv_txn_direction
  check (direction is null or direction in ('IN', 'OUT', 'DISPOSE'));
alter table public.inventory_transactions drop constraint if exists ck_inv_txn_one_lot;
alter table public.inventory_transactions add constraint ck_inv_txn_one_lot
  check (direction is null or num_nonnulls(reagent_lot_id, standard_lot_id) = 1);
alter table public.inventory_transactions drop constraint if exists ck_inv_txn_positive;
alter table public.inventory_transactions add constraint ck_inv_txn_positive
  check (direction is null or quantity > 0);
create index if not exists inv_txn_reagent_lot_idx on public.inventory_transactions (reagent_lot_id);
create index if not exists inv_txn_standard_lot_idx on public.inventory_transactions (standard_lot_id);

-- Ledger is append-only for everyone (DEC-09). Trigger on update/delete raises.
create or replace function public.inv_txn_append_only()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'LEDGER_APPEND_ONLY' using errcode = 'P0001';
end $$;
drop trigger if exists inv_txn_append_only on public.inventory_transactions;
create trigger inv_txn_append_only before update or delete on public.inventory_transactions
  for each row when (old.direction is not null) execute function public.inv_txn_append_only();

-- ---------------------------------------------------------------------------
-- 1. Lot registration and status (QA release)
-- ---------------------------------------------------------------------------
create or replace function public.wf_register_reagent_lot(
  p_reagent_id uuid, p_lot_no text, p_expiry_at timestamptz, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare lid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER']);
  if not exists (select 1 from public.reagents where id = p_reagent_id) then raise exception 'NOT_FOUND:reagent' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_lot_no, '')), '') is null then raise exception 'LOT_NO_REQUIRED' using errcode = '22023'; end if;
  if exists (select 1 from public.reagent_lots where reagent_id = p_reagent_id and lot_no = p_lot_no) then
    raise exception 'DUPLICATE_LOT' using errcode = '23505';
  end if;
  insert into public.reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
  values (p_reagent_id, p_lot_no, p_expiry_at, 'Quarantine', uid, uid) returning id into lid;
  perform public.wf_audit('REAGENT_LOT_REGISTERED', 'reagent_lots:' || lid, null, jsonb_build_object('lot_no', p_lot_no), p_correlation);
  return lid;
end $$;

create or replace function public.wf_register_standard_lot(
  p_standard_id uuid, p_lot_no text, p_valid_until date, p_coa_document_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare lid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  if not exists (select 1 from public.reference_standards where id = p_standard_id) then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_lot_no, '')), '') is null then raise exception 'LOT_NO_REQUIRED' using errcode = '22023'; end if;
  if exists (select 1 from public.standard_lots where standard_id = p_standard_id and lot_no = p_lot_no) then
    raise exception 'DUPLICATE_LOT' using errcode = '23505';
  end if;
  insert into public.standard_lots (standard_id, lot_no, valid_until, coa_document_id, status, created_by, updated_by)
  values (p_standard_id, p_lot_no, p_valid_until, p_coa_document_id, 'Quarantine', uid, uid) returning id into lid;
  perform public.wf_audit('STANDARD_LOT_REGISTERED', 'standard_lots:' || lid, null, jsonb_build_object('lot_no', p_lot_no), p_correlation);
  return lid;
end $$;

-- Release, hold or re-quarantine a lot. Release is QA only. Expired, Depleted and Disposed are set by the system.
create or replace function public.wf_set_lot_status(
  p_kind text, p_lot_id uuid, p_status text, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  cur text; uid uuid := public.current_app_user_id(); code text := null;
begin
  if p_kind not in ('REAGENT', 'STANDARD') then raise exception 'KIND_INVALID' using errcode = '22023'; end if;
  if p_status not in ('Released', 'On_Hold', 'Quarantine') then raise exception 'STATUS_NOT_SETTABLE' using errcode = '22023'; end if;
  if p_status = 'Released' then perform public.wf_require_role(array['QA_OFFICER']);
  else perform public.wf_require_role(array['QA_OFFICER', 'INVENTORY_OFFICER']); end if;
  if p_status in ('On_Hold', 'Quarantine') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_kind = 'REAGENT' then select status into cur from public.reagent_lots where id = p_lot_id for update;
  else select status into cur from public.standard_lots where id = p_lot_id for update; end if;
  if cur is null then raise exception 'NOT_FOUND:lot' using errcode = 'P0002'; end if;
  if cur in ('Expired', 'Depleted', 'Disposed') then code := 'LOT_STATUS_FINAL'; end if;
  if code is not null then
    perform public.wf_audit('LOT_STATUS_REFUSED', p_kind || ':' || p_lot_id, code, null, p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;
  if p_kind = 'REAGENT' then
    update public.reagent_lots set status = p_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_lot_id;
  else
    update public.standard_lots set status = p_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_lot_id;
  end if;
  perform public.wf_audit('LOT_STATUS_CHANGED', p_kind || ':' || p_lot_id, p_reason,
    jsonb_build_object('from', cur, 'to', p_status), p_correlation);
  return jsonb_build_object('ok', true, 'status', p_status, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 2. Movements (append-only ledger). Balance is derived from the ledger.
-- ---------------------------------------------------------------------------
create or replace function public.wf_record_lot_movement(
  p_kind text, p_lot_id uuid, p_direction text, p_quantity numeric, p_reason text,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  lot_no text; lot_status text; expired boolean; balance numeric := 0; newbal numeric;
  uid uuid := public.current_app_user_id(); uname text; code text := null; tid uuid; final_status text;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  if p_kind not in ('REAGENT', 'STANDARD') then raise exception 'KIND_INVALID' using errcode = '22023'; end if;
  if p_direction not in ('IN', 'OUT', 'DISPOSE') then raise exception 'DIRECTION_INVALID' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'QUANTITY_INVALID' using errcode = '22023'; end if;

  if p_kind = 'REAGENT' then
    select l.lot_no, l.status, (l.expiry_at is not null and l.expiry_at <= now())
      into lot_no, lot_status, expired from public.reagent_lots l where l.id = p_lot_id for update;
  else
    select l.lot_no, l.status, (l.valid_until is not null and l.valid_until < current_date)
      into lot_no, lot_status, expired from public.standard_lots l where l.id = p_lot_id for update;
  end if;
  if lot_no is null then raise exception 'NOT_FOUND:lot' using errcode = 'P0002'; end if;

  if p_kind = 'REAGENT' then
    select coalesce(sum(case direction when 'IN' then quantity else -quantity end), 0) into balance
      from public.inventory_transactions where reagent_lot_id = p_lot_id;
  else
    select coalesce(sum(case direction when 'IN' then quantity else -quantity end), 0) into balance
      from public.inventory_transactions where standard_lot_id = p_lot_id;
  end if;

  if p_direction = 'IN' then
    if lot_status = 'Disposed' or lot_status = 'Depleted' then code := 'LOT_NOT_RECEIVABLE';
    elsif expired or lot_status = 'Expired' then code := 'LOT_EXPIRED';
    end if;
  elsif p_direction = 'OUT' then
    if expired or lot_status = 'Expired' then code := 'LOT_EXPIRED';
    elsif lot_status not in ('Released', 'In_Use') then code := 'LOT_NOT_ISSUABLE';
    elsif p_quantity > balance then code := 'INSUFFICIENT_BALANCE';
    end if;
  else -- DISPOSE
    if nullif(btrim(coalesce(p_reason, '')), '') is null then code := 'REASON_REQUIRED';
    elsif lot_status = 'Disposed' then code := 'LOT_NOT_DISPOSABLE';
    elsif p_quantity > balance then code := 'INSUFFICIENT_BALANCE';
    end if;
  end if;

  if code is not null then
    perform public.wf_audit('LOT_MOVEMENT_REFUSED', p_kind || ':' || p_lot_id, code,
      jsonb_build_object('direction', p_direction, 'quantity', p_quantity), p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'balance', balance, 'correlation_id', p_correlation);
  end if;

  select username into uname from public.users where id = uid;
  newbal := case when p_direction = 'IN' then balance + p_quantity else balance - p_quantity end;
  insert into public.inventory_transactions (item, lot_ref, quantity, type, actor, timestamp, direction, reason,
                                             reagent_lot_id, standard_lot_id, created_by, updated_by)
  values (lot_no, lot_no, p_quantity, 'LOT_' || p_direction, coalesce(uname, 'system'),
          to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), p_direction, nullif(btrim(coalesce(p_reason, '')), ''),
          case when p_kind = 'REAGENT' then p_lot_id end, case when p_kind = 'STANDARD' then p_lot_id end, uid, uid)
  returning id into tid;

  final_status := null;
  if p_direction = 'OUT' and newbal = 0 then final_status := 'Depleted';
  elsif p_direction = 'DISPOSE' and newbal = 0 then final_status := 'Disposed';
  end if;
  if final_status is not null then
    if p_kind = 'REAGENT' then update public.reagent_lots set status = final_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_lot_id;
    else update public.standard_lots set status = final_status, updated_by = uid, updated_at = now(), version = version + 1 where id = p_lot_id; end if;
  end if;

  perform public.wf_audit('LOT_MOVEMENT_RECORDED', p_kind || ':' || p_lot_id, p_reason,
    jsonb_build_object('txn_id', tid, 'direction', p_direction, 'quantity', p_quantity, 'balance', newbal, 'status', coalesce(final_status, lot_status)), p_correlation);
  return jsonb_build_object('ok', true, 'txn_id', tid, 'balance', newbal, 'status', coalesce(final_status, lot_status), 'correlation_id', p_correlation);
end $$;

-- Read path for PG-RES-REAGENT-LOTS, PG-RES-STD-LOTS, PG-RES-STOCK, PG-RES-EXPIRY.
create or replace function public.wf_list_lots(p_kind text)
returns table (lot_id uuid, item_id uuid, lot_no text, status text, expires_on timestamptz, balance numeric)
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'AUDITOR']);
  if p_kind = 'REAGENT' then
    return query
      select l.id, l.reagent_id, l.lot_no, l.status, l.expiry_at,
             coalesce((select sum(case t.direction when 'IN' then t.quantity else -t.quantity end)
                         from public.inventory_transactions t where t.reagent_lot_id = l.id), 0)
        from public.reagent_lots l order by l.lot_no;
  elsif p_kind = 'STANDARD' then
    return query
      select l.id, l.standard_id, l.lot_no, l.status, l.valid_until::timestamptz,
             coalesce((select sum(case t.direction when 'IN' then t.quantity else -t.quantity end)
                         from public.inventory_transactions t where t.standard_lot_id = l.id), 0)
        from public.standard_lots l order by l.lot_no;
  else
    raise exception 'KIND_INVALID' using errcode = '22023';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Grants
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select unnest(array[
      'inv_txn_append_only()',
      'wf_register_reagent_lot(uuid,text,timestamptz,uuid)',
      'wf_register_standard_lot(uuid,text,date,uuid,uuid)',
      'wf_set_lot_status(text,uuid,text,text,uuid)',
      'wf_record_lot_movement(text,uuid,text,numeric,text,uuid)',
      'wf_list_lots(text)']) loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
end $$;
grant execute on function public.wf_register_reagent_lot(uuid,text,timestamptz,uuid) to authenticated;
grant execute on function public.wf_register_standard_lot(uuid,text,date,uuid,uuid) to authenticated;
grant execute on function public.wf_set_lot_status(text,uuid,text,text,uuid) to authenticated;
grant execute on function public.wf_record_lot_movement(text,uuid,text,numeric,text,uuid) to authenticated;
grant execute on function public.wf_list_lots(text) to authenticated;
