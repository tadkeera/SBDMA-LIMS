-- Station 3C-4 DB checks for migration 0036 (M08 reagents, standards, receipts, issue, release, SDS).
-- Runner: select * from public.run_station3c4_db_tests();
-- Write checks create SIMULATED-3C4 fixture rows with a unique tag. Nothing is deleted (DEC-09).
-- Each role check switches to the signed-in role through request.jwt.claims, as in station3c2_tests.sql.
create or replace function public.run_station3c4_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_inv uuid; v_qa uuid; v_an uuid;
  v_tag text := 'SIMULATED-3C4-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
  v_pass boolean; v_detail text; v_r jsonb; v_rg uuid; v_lot uuid; v_std uuid; v_slot uuid; v_n int; v_hash text;
  v_corr uuid := gen_random_uuid();
begin
  create temp table if not exists s3c4_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3c4_results;
  select auth_user_id into v_inv from users where username = 'test.inventory-officer';
  select auth_user_id into v_qa from users where username = 'demo.qa';
  select auth_user_id into v_an from users where username = 'demo.analyst';

  -- S3C4-01 no direct privilege for authenticated on the 0036 tables (DEC-67)
  select count(*) into v_n from information_schema.role_table_grants
   where grantee = 'authenticated' and table_schema = 'public'
     and table_name in ('reagents', 'reagent_lots', 'reference_standards', 'standard_lots', 'inventory_transactions', 'documents')
     and privilege_type <> '';
  v_pass := v_n = 0; v_detail := 'direct privileges: ' || v_n;
  insert into s3c4_results values ('S3C4-01', 'authenticated has no direct privilege on reagents, lots, standards, ledger, documents (DEC-67)', v_pass, v_detail);

  -- S3C4-02 ANALYST is refused the catalog write (42501 FORBIDDEN_ROLE)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_create_reagent(v_tag || '-AN', 'x', gen_random_uuid());
    reset role; v_pass := false; v_detail := 'ANALYST was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-02', 'ANALYST is refused wf_create_reagent (42501)', v_pass, v_detail);

  -- S3C4-03 QA_OFFICER is refused receipt (receipt belongs to INVENTORY_OFFICER)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_receive_lot('REAGENT', gen_random_uuid(), 'x', now() + interval '1 year', 1, null, null, gen_random_uuid());
    reset role; v_pass := false; v_detail := 'QA was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-03', 'QA_OFFICER is refused wf_receive_lot (42501)', v_pass, v_detail);

  -- S3C4-04 INVENTORY_OFFICER creates a catalog item (SIMULATED-3C4)
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    v_rg := public.wf_create_reagent(v_tag || '-R1', 'SIMULATED reagent ' || v_tag, v_corr);
    v_pass := v_rg is not null; v_detail := 'created ' || v_rg;
  exception when others then
    v_pass := false; v_detail := sqlerrm;
  end;
  reset role;
  insert into s3c4_results values ('S3C4-04', 'INVENTORY_OFFICER creates a reagent catalog item (SIMULATED-3C4)', v_pass, v_detail);

  -- S3C4-05 duplicate code is refused (23505, shown as 409)
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.wf_create_reagent(v_tag || '-R1', 'dup', gen_random_uuid());
    reset role; v_pass := false; v_detail := 'duplicate was accepted';
  exception when sqlstate '23505' then
    reset role; v_pass := true; v_detail := 'refused with 23505';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-05', 'duplicate reagent code is refused (DUPLICATE_CODE)', v_pass, v_detail);

  -- S3C4-06 receipt with an expiry in the past is refused and leaves no lot row
  select count(*) into v_n from public.reagent_lots where reagent_id = v_rg;
  begin
    perform public.wf_receive_lot('REAGENT', v_rg, 'LOT-PAST', now() - interval '1 day', 5, null, null, gen_random_uuid());
    v_pass := false; v_detail := 'past expiry accepted';
  exception when others then
    v_pass := sqlerrm like 'EXPIRY_NOT_FUTURE%' and (select count(*) from public.reagent_lots where reagent_id = v_rg) = v_n;
    v_detail := sqlerrm;
  end;
  reset role;
  insert into s3c4_results values ('S3C4-06', 'receipt with a past expiry is refused and creates no lot (EXPIRY_NOT_FUTURE)', v_pass, v_detail);

  -- S3C4-07 valid receipt: lot created in Quarantine with balance 10, in one transaction
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    v_r := public.wf_receive_lot('REAGENT', v_rg, 'LOT-' || substr(v_tag, 15), now() + interval '1 year', 10, 'SIMULATED-3C4 receipt', null, gen_random_uuid());
    v_lot := (v_r->>'lot_id')::uuid;
    v_pass := (v_r->>'balance')::numeric = 10;
    v_detail := 'balance ' || (v_r->>'balance');
  exception when others then
    v_pass := false; v_detail := sqlerrm;
  end;
  reset role;
  -- The status is read after reset role: authenticated has no direct SELECT on reagent_lots (DEC-67).
  if v_lot is not null then
    select status into v_detail from public.reagent_lots where id = v_lot;
    v_pass := v_pass and v_detail = 'Quarantine';
    v_detail := 'balance 10, status ' || v_detail;
  end if;
  insert into s3c4_results values ('S3C4-07', 'valid receipt creates a Quarantine lot with balance 10 (SIMULATED-3C4)', v_pass, v_detail);

  -- S3C4-08 issue from a Quarantine lot is refused (LOT_NOT_ISSUABLE), ledger unchanged
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if v_lot is null then
    v_r := jsonb_build_object('code', 'NO_LOT_FROM_S3C4_07');
  else
    v_r := public.wf_record_lot_movement('REAGENT', v_lot, 'OUT', 1, 'SIMULATED-3C4 issue while quarantined', gen_random_uuid());
  end if;
  reset role;
  v_pass := v_r->>'code' = 'LOT_NOT_ISSUABLE' and (v_r->>'ok')::boolean is false;
  insert into s3c4_results values ('S3C4-08', 'issue from a Quarantine lot is refused (LOT_NOT_ISSUABLE)', v_pass, coalesce(v_r->>'code', 'no code'));

  -- S3C4-09 QA_OFFICER releases the lot; issue within balance is accepted, over balance is refused
  perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if v_lot is null then
    v_r := jsonb_build_object('ok', false, 'code', 'NO_LOT_FROM_S3C4_07');
  else
    v_r := public.wf_set_lot_status('REAGENT', v_lot, 'Released', null, gen_random_uuid());
  end if;
  reset role;
  if (v_r->>'ok')::boolean is not true then
    v_pass := false; v_detail := 'release refused: ' || coalesce(v_r->>'code', '?');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := public.wf_record_lot_movement('REAGENT', v_lot, 'OUT', 3, 'SIMULATED-3C4 issue', gen_random_uuid());
    reset role;
    v_pass := (v_r->>'ok')::boolean and (v_r->>'balance')::numeric = 7;
    perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := jsonb_build_object('over', public.wf_record_lot_movement('REAGENT', v_lot, 'OUT', 99, 'SIMULATED-3C4 over-issue', gen_random_uuid()));
    reset role;
    v_pass := v_pass and (v_r->'over'->>'code') = 'INSUFFICIENT_BALANCE';
    v_detail := 'balance after issue 7; over-issue code ' || coalesce(v_r->'over'->>'code', '?');
  end if;
  insert into s3c4_results values ('S3C4-09', 'released lot: issue of 3 accepted (balance 7), issue of 99 refused (INSUFFICIENT_BALANCE)', v_pass, coalesce(v_detail, ''));

  -- S3C4-10 a catalog item with lots cannot be disabled (CATALOG_IN_USE, never deleted)
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.wf_set_reagent_active(v_rg, false, 'SIMULATED-3C4 disable attempt', gen_random_uuid());
    reset role; v_pass := false; v_detail := 'disable accepted';
  exception when others then
    reset role; v_pass := sqlerrm like 'CATALOG_IN_USE%'; v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-10', 'a reagent with lots cannot be disabled (CATALOG_IN_USE)', v_pass, v_detail);

  -- S3C4-11 standard lot without a CoA cannot be released (COA_REQUIRED)
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_std := public.wf_create_reference_standard(v_tag || '-S1', 'SIMULATED standard ' || v_tag, 98.5, gen_random_uuid());
  v_slot := public.wf_register_standard_lot(v_std, 'SLOT-' || substr(v_tag, 15), (current_date + 365), null, gen_random_uuid());
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.wf_set_lot_status('STANDARD', v_slot, 'Released', null, gen_random_uuid());
    reset role; v_pass := false; v_detail := 'release without CoA accepted';
  exception when others then
    reset role; v_pass := sqlerrm like 'COA_REQUIRED%'; v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-11', 'standard lot without a CoA cannot be released (COA_REQUIRED)', v_pass, v_detail);

  -- S3C4-12 an expired reagent lot is blocked from issue (LOT_EXPIRED). Fixture inserted as owner, SIMULATED-3C4.
  insert into public.reagent_lots (reagent_id, lot_no, expiry_at, status) values (v_rg, 'EXP-' || substr(v_tag, 15), now() - interval '1 day', 'Released')
    returning id into v_lot;
  insert into public.inventory_transactions (item, lot_ref, quantity, type, actor, timestamp, direction, reason, reagent_lot_id)
    values ('EXP-' || substr(v_tag, 15), 'EXP-' || substr(v_tag, 15), 4, 'LOT_IN', 'fixture', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'IN', 'SIMULATED-3C4 fixture', v_lot);
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_r := public.wf_record_lot_movement('REAGENT', v_lot, 'OUT', 1, 'SIMULATED-3C4 issue expired', gen_random_uuid());
  reset role;
  v_pass := v_r->>'code' = 'LOT_EXPIRED';
  insert into s3c4_results values ('S3C4-12', 'issue from an expired lot is refused (LOT_EXPIRED)', v_pass, coalesce(v_r->>'code', 'no code'));

  -- S3C4-13 SDS: a malformed SHA-256 is refused; a valid one is recorded and the earlier effective version is archived
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.wf_record_sds('REAGENT', v_rg, 'SDS ' || v_tag, 'v1', 'not-a-hash', gen_random_uuid());
    v_pass := false; v_detail := 'bad hash accepted';
  exception when others then
    v_pass := sqlerrm like 'SDS_HASH_INVALID%'; v_detail := sqlerrm;
  end;
  begin
    v_hash := encode(sha256(convert_to(v_tag || 'a', 'UTF8')), 'hex');
    perform public.wf_record_sds('REAGENT', v_rg, 'SDS ' || v_tag, 'v1', v_hash, gen_random_uuid());
    v_hash := encode(sha256(convert_to(v_tag || 'b', 'UTF8')), 'hex');
    perform public.wf_record_sds('REAGENT', v_rg, 'SDS ' || v_tag, 'v2', v_hash, gen_random_uuid());
  exception when others then
    v_pass := false; v_detail := sqlerrm;
  end;
  reset role;
  -- Counts are read after reset role (no direct SELECT for authenticated on documents, DEC-67).
  if v_pass is not false then
    select count(*) into v_n from public.documents where reagent_id = v_rg and type = 'SDS' and status = 'Effective';
    v_pass := v_n = 1;
    select count(*) into v_n from public.documents where reagent_id = v_rg and type = 'SDS' and status = 'Superseded';
    v_pass := v_pass and v_n = 1;
    v_detail := 'one effective and one superseded version';
  end if;
  insert into s3c4_results values ('S3C4-13', 'SDS: malformed hash refused; new version archives the previous one (no delete)', v_pass, coalesce(v_detail, 'ok'));

  -- S3C4-14 the ledger stays append-only (DEC-09): an update of a ledger row is refused
  begin
    update public.inventory_transactions set quantity = quantity where reagent_lot_id = v_lot;
    v_pass := false; v_detail := 'ledger update accepted';
  exception when others then
    v_pass := sqlerrm like '%LEDGER_APPEND_ONLY%' or sqlerrm like '%append%' or sqlerrm like '%not allowed%';
    v_detail := sqlerrm;
  end;
  insert into s3c4_results values ('S3C4-14', 'inventory ledger rows cannot be updated (append-only)', v_pass, v_detail);

  return query select * from s3c4_results order by test_id;
end $$;

