-- Wave 3, Station 3C-4 (M08 reagents, reference standards, stock, receipts, issue, expiry, SDS).
-- Additive only (DEC-67, DEC-09): no table is dropped, no row is deleted, migrations 0001-0035 are untouched.
-- Every new function is SECURITY DEFINER, checks its role with wf_require_role, and is granted to authenticated only.
-- No direct table privilege is added for authenticated. Rules follow DEC-74 (GAP-11 minimum rules, PROVISIONAL)
-- and PAGE_SPEC_MASTER_APPROVED_173 (PG-RES-REAGENT-CAT ... PG-RES-SDS).
-- Runner: run_migration.py dry (BEGIN ... ROLLBACK) first, then live. The runner wraps this file in its own transaction.

-- 1. Additive columns. is_active lets a catalog item be disabled instead of deleted (DEC-09).
alter table public.reagents add column if not exists is_active boolean not null default true;
alter table public.reference_standards add column if not exists is_active boolean not null default true;
alter table public.documents add column if not exists reagent_id uuid references public.reagents(id) on delete restrict;
alter table public.documents add column if not exists standard_id uuid references public.reference_standards(id) on delete restrict;

-- 2. Reagent catalog (PG-RES-REAGENT-CAT). Write: INVENTORY_OFFICER (derived role, DEC-36). Read: lab roles.
create or replace function public.wf_list_reagents()
returns table (id uuid, code text, name text, is_active boolean, version integer, lot_count bigint, balance numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR']);
  return query
    select r.id, r.code, r.name, r.is_active, r.version,
           (select count(*) from public.reagent_lots l where l.reagent_id = r.id),
           coalesce((select sum(case t.direction when 'IN' then t.quantity else -t.quantity end)
                       from public.inventory_transactions t
                       join public.reagent_lots l on l.id = t.reagent_lot_id
                      where l.reagent_id = r.id), 0)
      from public.reagents r order by r.code;
end $$;

create or replace function public.wf_create_reagent(p_code text, p_name text, p_correlation uuid default gen_random_uuid())
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  if exists (select 1 from public.reagents where code = btrim(p_code)) then raise exception 'DUPLICATE_CODE' using errcode = '23505'; end if;
  insert into public.reagents (code, name, is_active, created_by, updated_by)
  values (btrim(p_code), btrim(p_name), true, uid, uid) returning id into rid;
  perform public.wf_audit('REAGENT_CREATED', 'reagents:' || rid, null, jsonb_build_object('code', btrim(p_code)), p_correlation);
  return rid;
end $$;

create or replace function public.wf_update_reagent(p_id uuid, p_name text, p_expected_version integer, p_correlation uuid default gen_random_uuid())
returns integer language plpgsql security definer set search_path = public as $$
declare cur_v integer; uid uuid := public.current_app_user_id(); nv integer;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER']);
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  select version into cur_v from public.reagents where id = p_id for update;
  if cur_v is null then raise exception 'NOT_FOUND:reagent' using errcode = 'P0002'; end if;
  if cur_v <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = '40001'; end if;
  update public.reagents set name = btrim(p_name), updated_by = uid, updated_at = now(), version = version + 1
   where id = p_id returning version into nv;
  perform public.wf_audit('REAGENT_UPDATED', 'reagents:' || p_id, null, jsonb_build_object('version', nv), p_correlation);
  return nv;
end $$;

create or replace function public.wf_set_reagent_active(p_id uuid, p_active boolean, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.current_app_user_id(); cur_active boolean;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER']);
  select is_active into cur_active from public.reagents where id = p_id for update;
  if cur_active is null then raise exception 'NOT_FOUND:reagent' using errcode = 'P0002'; end if;
  if p_active = false then
    if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
    -- A reagent with lots is in use: it can be disabled only while it has no lot (never deleted, DEC-09).
    if exists (select 1 from public.reagent_lots where reagent_id = p_id) then raise exception 'CATALOG_IN_USE' using errcode = 'P0001'; end if;
  end if;
  update public.reagents set is_active = p_active, updated_by = uid, updated_at = now(), version = version + 1 where id = p_id;
  perform public.wf_audit('REAGENT_ACTIVE_CHANGED', 'reagents:' || p_id, p_reason, jsonb_build_object('active', p_active), p_correlation);
  return jsonb_build_object('ok', true, 'is_active', p_active, 'correlation_id', p_correlation);
end $$;

-- 3. Reference standards catalog (PG-RES-STD-CAT). Write: INVENTORY_OFFICER and QA_OFFICER.
create or replace function public.wf_list_reference_standards()
returns table (id uuid, code text, name text, potency numeric, is_active boolean, version integer, lot_count bigint, balance numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR']);
  return query
    select s.id, s.code, s.name, s.potency, s.is_active, s.version,
           (select count(*) from public.standard_lots l where l.standard_id = s.id),
           coalesce((select sum(case t.direction when 'IN' then t.quantity else -t.quantity end)
                       from public.inventory_transactions t
                       join public.standard_lots l on l.id = t.standard_lot_id
                      where l.standard_id = s.id), 0)
      from public.reference_standards s order by s.code;
end $$;

create or replace function public.wf_create_reference_standard(p_code text, p_name text, p_potency numeric, p_correlation uuid default gen_random_uuid())
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  if nullif(btrim(coalesce(p_code, '')), '') is null then raise exception 'CODE_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  if p_potency is not null and p_potency <= 0 then raise exception 'POTENCY_INVALID' using errcode = '22023'; end if;
  if exists (select 1 from public.reference_standards where code = btrim(p_code)) then raise exception 'DUPLICATE_CODE' using errcode = '23505'; end if;
  insert into public.reference_standards (code, name, potency, is_active, created_by, updated_by)
  values (btrim(p_code), btrim(p_name), p_potency, true, uid, uid) returning id into sid;
  perform public.wf_audit('STANDARD_CREATED', 'reference_standards:' || sid, null, jsonb_build_object('code', btrim(p_code)), p_correlation);
  return sid;
end $$;

create or replace function public.wf_update_reference_standard(p_id uuid, p_name text, p_potency numeric, p_expected_version integer, p_correlation uuid default gen_random_uuid())
returns integer language plpgsql security definer set search_path = public as $$
declare cur_v integer; uid uuid := public.current_app_user_id(); nv integer;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  if p_potency is not null and p_potency <= 0 then raise exception 'POTENCY_INVALID' using errcode = '22023'; end if;
  select version into cur_v from public.reference_standards where id = p_id for update;
  if cur_v is null then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
  if cur_v <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = '40001'; end if;
  update public.reference_standards set name = btrim(p_name), potency = p_potency, updated_by = uid, updated_at = now(), version = version + 1
   where id = p_id returning version into nv;
  perform public.wf_audit('STANDARD_UPDATED', 'reference_standards:' || p_id, null, jsonb_build_object('version', nv), p_correlation);
  return nv;
end $$;

create or replace function public.wf_set_reference_standard_active(p_id uuid, p_active boolean, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.current_app_user_id(); cur_active boolean;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  select is_active into cur_active from public.reference_standards where id = p_id for update;
  if cur_active is null then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
  if p_active = false then
    if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
    if exists (select 1 from public.standard_lots where standard_id = p_id) then raise exception 'CATALOG_IN_USE' using errcode = 'P0001'; end if;
  end if;
  update public.reference_standards set is_active = p_active, updated_by = uid, updated_at = now(), version = version + 1 where id = p_id;
  perform public.wf_audit('STANDARD_ACTIVE_CHANGED', 'reference_standards:' || p_id, p_reason, jsonb_build_object('active', p_active), p_correlation);
  return jsonb_build_object('ok', true, 'is_active', p_active, 'correlation_id', p_correlation);
end $$;

-- 4. Release rule: a standard lot needs its CoA before QA can release it (DEC-74, GAP-11, PG-RES-STD-LOTS).
--    Also refused when the lot is past its expiry date. Otherwise the body is the 0029 body, unchanged.
create or replace function public.wf_set_lot_status(p_kind text, p_lot_id uuid, p_status text, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cur text; uid uuid := public.current_app_user_id(); code text := null;
  coa uuid; expired boolean;
begin
  if p_kind not in ('REAGENT', 'STANDARD') then raise exception 'KIND_INVALID' using errcode = '22023'; end if;
  if p_status not in ('Released', 'On_Hold', 'Quarantine') then raise exception 'STATUS_NOT_SETTABLE' using errcode = '22023'; end if;
  if p_status = 'Released' then perform public.wf_require_role(array['QA_OFFICER']);
  else perform public.wf_require_role(array['QA_OFFICER', 'INVENTORY_OFFICER']); end if;
  if p_status in ('On_Hold', 'Quarantine') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_kind = 'REAGENT' then select status, (expiry_at is not null and expiry_at <= now()) into cur, expired from public.reagent_lots where id = p_lot_id for update;
  else select status, (valid_until is not null and valid_until < current_date), coa_document_id into cur, expired, coa from public.standard_lots where id = p_lot_id for update; end if;
  if cur is null then raise exception 'NOT_FOUND:lot' using errcode = 'P0002'; end if;
  if cur in ('Expired', 'Depleted', 'Disposed') then code := 'LOT_STATUS_FINAL'; end if;
  if code is null and p_status = 'Released' and p_kind = 'STANDARD' and coa is null then raise exception 'COA_REQUIRED' using errcode = '22023'; end if;
  if code is null and p_status = 'Released' and expired then raise exception 'LOT_EXPIRED' using errcode = 'P0001'; end if;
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

-- 5. Receipt (PG-RES-RECEIPT): creates the lot and its IN movement in ONE transaction.
--    The IN movement uses wf_record_lot_movement (0029 rules). A refusal raises, which rolls back the new lot.
create or replace function public.wf_receive_lot(p_kind text, p_item_id uuid, p_lot_no text, p_expiry timestamptz,
                                                 p_quantity numeric, p_reason text, p_coa_document_id uuid default null,
                                                 p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  lid uuid; uid uuid := public.current_app_user_id(); r jsonb; item_active boolean; exp_date date;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER']);
  if p_kind not in ('REAGENT', 'STANDARD') then raise exception 'KIND_INVALID' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'QUANTITY_INVALID' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_lot_no, '')), '') is null then raise exception 'LOT_NO_REQUIRED' using errcode = '22023'; end if;
  if p_expiry is null then raise exception 'EXPIRY_REQUIRED' using errcode = '22023'; end if;
  if p_kind = 'REAGENT' then
    select is_active into item_active from public.reagents where id = p_item_id;
    if item_active is null then raise exception 'NOT_FOUND:reagent' using errcode = 'P0002'; end if;
    if not item_active then raise exception 'ITEM_INACTIVE' using errcode = 'P0001'; end if;
    if p_expiry <= now() then raise exception 'EXPIRY_NOT_FUTURE' using errcode = '22023'; end if;
    if exists (select 1 from public.reagent_lots where reagent_id = p_item_id and lot_no = btrim(p_lot_no)) then
      raise exception 'DUPLICATE_LOT' using errcode = '23505';
    end if;
    insert into public.reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
    values (p_item_id, btrim(p_lot_no), p_expiry, 'Quarantine', uid, uid) returning id into lid;
  else
    select is_active into item_active from public.reference_standards where id = p_item_id;
    if item_active is null then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
    if not item_active then raise exception 'ITEM_INACTIVE' using errcode = 'P0001'; end if;
    exp_date := (p_expiry at time zone 'UTC')::date;
    if exp_date <= (now() at time zone 'UTC')::date then raise exception 'EXPIRY_NOT_FUTURE' using errcode = '22023'; end if;
    if p_coa_document_id is null then raise exception 'COA_REQUIRED' using errcode = '22023'; end if;
    if not exists (select 1 from public.documents where id = p_coa_document_id) then raise exception 'NOT_FOUND:coa' using errcode = 'P0002'; end if;
    if exists (select 1 from public.standard_lots where standard_id = p_item_id and lot_no = btrim(p_lot_no)) then
      raise exception 'DUPLICATE_LOT' using errcode = '23505';
    end if;
    insert into public.standard_lots (standard_id, lot_no, valid_until, coa_document_id, status, created_by, updated_by)
    values (p_item_id, btrim(p_lot_no), exp_date, p_coa_document_id, 'Quarantine', uid, uid) returning id into lid;
  end if;
  r := public.wf_record_lot_movement(p_kind, lid, 'IN', p_quantity, coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'RECEIPT'), p_correlation);
  if (r->>'ok')::boolean is not true then raise exception '%', r->>'code' using errcode = 'P0001'; end if;
  perform public.wf_audit('LOT_RECEIVED', p_kind || ':' || lid, p_reason, jsonb_build_object('quantity', p_quantity), p_correlation);
  return jsonb_build_object('ok', true, 'lot_id', lid, 'txn_id', r->'txn_id', 'balance', r->'balance', 'correlation_id', p_correlation);
end $$;

-- 6. Read-only ledger (PG-RES-STOCK, dash). Append-only table, read as stored.
create or replace function public.wf_list_inventory_ledger(p_limit integer default 200)
returns table (id uuid, item text, lot_ref text, direction text, type text, quantity numeric, reason text, actor text,
               ts text, reagent_lot_id uuid, standard_lot_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR']);
  if p_limit is null or p_limit < 1 or p_limit > 1000 then raise exception 'LIMIT_INVALID' using errcode = '22023'; end if;
  return query
    select t.id, t.item, t.lot_ref, t.direction, t.type, t.quantity, t.reason, t.actor, t."timestamp"::text,
           t.reagent_lot_id, t.standard_lot_id, t.created_at
      from public.inventory_transactions t order by t.created_at desc limit p_limit;
end $$;

-- 7. SDS register (PG-RES-SDS). Metadata and SHA-256 only. File bytes are not stored (no storage bucket in this station; GAP-3C4-SDS-BYTES).
create or replace function public.wf_list_sds()
returns table (id uuid, title text, version_label text, status text, content_hash text, reagent_id uuid, standard_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'INSTRUMENT_OFFICER', 'RECEPTION_OFFICER']);
  return query
    select d.id, d.title, d.version_label, d.status, d.content_hash, d.reagent_id, d.standard_id, d.created_at
      from public.documents d where d.type = 'SDS' order by d.created_at desc;
end $$;

create or replace function public.wf_record_sds(p_kind text, p_item_id uuid, p_title text, p_version_label text, p_content_hash text, p_correlation uuid default gen_random_uuid())
returns uuid language plpgsql security definer set search_path = public as $$
declare did uuid; uid uuid := public.current_app_user_id(); item_active boolean; rid uuid; sid uuid;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  if p_kind not in ('REAGENT', 'STANDARD') then raise exception 'KIND_INVALID' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_version_label, '')), '') is null then raise exception 'VERSION_LABEL_REQUIRED' using errcode = '22023'; end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then raise exception 'SDS_HASH_INVALID' using errcode = '22023'; end if;
  if p_kind = 'REAGENT' then
    select is_active into item_active from public.reagents where id = p_item_id;
    if item_active is null then raise exception 'NOT_FOUND:reagent' using errcode = 'P0002'; end if;
    rid := p_item_id;
  else
    select is_active into item_active from public.reference_standards where id = p_item_id;
    if item_active is null then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
    sid := p_item_id;
  end if;
  -- Earlier effective SDS for the same item is archived as Superseded, never deleted (DEC-09).
  update public.documents set status = 'Superseded', updated_by = uid, updated_at = now(), version = version + 1
   where type = 'SDS' and status = 'Effective' and (reagent_id is not distinct from rid) and (standard_id is not distinct from sid);
  insert into public.documents (type, title, version_label, status, content_hash, reagent_id, standard_id, created_by, updated_by)
  values ('SDS', btrim(p_title), btrim(p_version_label), 'Effective', p_content_hash, rid, sid, uid, uid) returning id into did;
  perform public.wf_audit('SDS_RECORDED', 'documents:' || did, null, jsonb_build_object('kind', p_kind, 'item', p_item_id), p_correlation);
  return did;
end $$;

-- 8. Grants: no direct table privilege. Each new or redefined function is callable by authenticated only.
revoke all on function public.wf_list_reagents() from public, anon;
revoke all on function public.wf_create_reagent(text, text, uuid) from public, anon;
revoke all on function public.wf_update_reagent(uuid, text, integer, uuid) from public, anon;
revoke all on function public.wf_set_reagent_active(uuid, boolean, text, uuid) from public, anon;
revoke all on function public.wf_list_reference_standards() from public, anon;
revoke all on function public.wf_create_reference_standard(text, text, numeric, uuid) from public, anon;
revoke all on function public.wf_update_reference_standard(uuid, text, numeric, integer, uuid) from public, anon;
revoke all on function public.wf_set_reference_standard_active(uuid, boolean, text, uuid) from public, anon;
revoke all on function public.wf_set_lot_status(text, uuid, text, text, uuid) from public, anon;
revoke all on function public.wf_receive_lot(text, uuid, text, timestamptz, numeric, text, uuid, uuid) from public, anon;
revoke all on function public.wf_list_inventory_ledger(integer) from public, anon;
revoke all on function public.wf_list_sds() from public, anon;
revoke all on function public.wf_record_sds(text, uuid, text, text, text, uuid) from public, anon;

grant execute on function public.wf_list_reagents() to authenticated;
grant execute on function public.wf_create_reagent(text, text, uuid) to authenticated;
grant execute on function public.wf_update_reagent(uuid, text, integer, uuid) to authenticated;
grant execute on function public.wf_set_reagent_active(uuid, boolean, text, uuid) to authenticated;
grant execute on function public.wf_list_reference_standards() to authenticated;
grant execute on function public.wf_create_reference_standard(text, text, numeric, uuid) to authenticated;
grant execute on function public.wf_update_reference_standard(uuid, text, numeric, integer, uuid) to authenticated;
grant execute on function public.wf_set_reference_standard_active(uuid, boolean, text, uuid) to authenticated;
grant execute on function public.wf_set_lot_status(text, uuid, text, text, uuid) to authenticated;
grant execute on function public.wf_receive_lot(text, uuid, text, timestamptz, numeric, text, uuid, uuid) to authenticated;
grant execute on function public.wf_list_inventory_ledger(integer) to authenticated;
grant execute on function public.wf_list_sds() to authenticated;
grant execute on function public.wf_record_sds(text, uuid, text, text, text, uuid) to authenticated;
