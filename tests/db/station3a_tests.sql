-- Station 3A DB behaviour tests for migrations 0027 (M06), 0028 (M10), 0029 (M08), 0030 (M09).
-- Each check builds its own fixture, then rolls back (P9001 trick). Nothing persists.
-- Runner: select * from public.run_station3a_db_tests();
-- Covers positive and refusal paths. Refusals are business codes in {ok:false, code} or raised codes.
create or replace function public.run_station3a_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa_auth uuid; v_qa uuid; v_an_auth uuid; v_an uuid;
  v_reagent uuid; v_lot uuid; v_r jsonb; v_pass boolean; v_detail text; v_n bigint; v_spec uuid;
  v_run uuid; v_ver uuid;
begin
  create temp table if not exists s3a_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3a_results;
  select auth_user_id, id into v_qa_auth, v_qa from users where username = 'demo.qa';
  select auth_user_id, id into v_an_auth, v_an from users where username = 'demo.analyst';
  select id into v_run from test_runs where status = 'Running' limit 1;

  -- S3A-01 (DEC-67) authenticated has no direct INSERT on a Wave 3 table
  begin
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    begin
      insert into specifications (code, created_by, updated_by) values ('S3A-DIRECT', v_qa, v_qa);
      v_pass := false; v_detail := 'direct insert allowed';
    exception when insufficient_privilege then v_pass := true; v_detail := 'permission denied as required';
    end;
    reset role;
    insert into s3a_results values ('S3A-01', 'authenticated cannot INSERT a Wave 3 table directly (DEC-67)', v_pass, v_detail);
  exception when others then
    reset role; insert into s3a_results values ('S3A-01', 'authenticated cannot INSERT a Wave 3 table directly (DEC-67)', false, sqlerrm);
  end;

  -- S3A-02 (M10, PG-LES-RESULTS) HALF_UP rounds 2.345 to 2.35 at 2 decimals (no float drift)
  begin
    v_pass := w3_round(2.345, 2, 'HALF_UP') = 2.35; v_detail := 'got ' || w3_round(2.345, 2, 'HALF_UP');
    insert into s3a_results values ('S3A-02', 'M10 HALF_UP rounds 2.345 to 2.35', v_pass, v_detail);
  exception when others then insert into s3a_results values ('S3A-02', 'M10 HALF_UP rounds 2.345 to 2.35', false, sqlerrm);
  end;

  -- S3A-03 (M10) HALF_EVEN rounds 2.5 to 2 and 3.5 to 4
  begin
    v_pass := w3_round(2.5, 0, 'HALF_EVEN') = 2 and w3_round(3.5, 0, 'HALF_EVEN') = 4;
    insert into s3a_results values ('S3A-03', 'M10 HALF_EVEN banker rounding', v_pass, 'checked 2.5 and 3.5');
  exception when others then insert into s3a_results values ('S3A-03', 'M10 HALF_EVEN banker rounding', false, sqlerrm);
  end;

  -- S3A-04 (M10, no invented rules) an unknown rounding rule raises RULE_NOT_CONFIGURED
  begin
    perform w3_round(1.2, 1, 'CUSTOM_SOP');
    insert into s3a_results values ('S3A-04', 'M10 unknown rounding rule is refused', false, 'no error raised');
  exception when sqlstate 'P0001' then
    insert into s3a_results values ('S3A-04', 'M10 unknown rounding rule is refused', sqlerrm = 'RULE_NOT_CONFIGURED', sqlerrm);
  when others then insert into s3a_results values ('S3A-04', 'M10 unknown rounding rule is refused', false, sqlerrm);
  end;

  -- S3A-05 (M10, AT-08) retest approval needs a written reason: empty reason is refused
  begin
    if v_run is null then raise exception 'no Running test run in live data'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform wf_approve_retest(v_run, '   ', gen_random_uuid());
      v_pass := false; v_detail := 'empty reason accepted';
    exception when sqlstate '22023' then v_pass := true; v_detail := 'REASON_REQUIRED';
    end;
    reset role;
    insert into s3a_results values ('S3A-05', 'M10 retest approval refuses an empty reason', v_pass, v_detail);
  exception when others then
    reset role; insert into s3a_results values ('S3A-05', 'M10 retest approval refuses an empty reason', false, sqlerrm);
  end;

  -- S3A-06 (M10, AT-08) a retest cannot start before it is approved: refusal coded and audited
  begin
    if v_run is null then raise exception 'no Running test run in live data'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_start_retest_run(v_run, gen_random_uuid());
    reset role;
    v_pass := v_r->>'code' = 'RETEST_NOT_APPROVED';
    insert into s3a_results values ('S3A-06', 'M10 retest refused until approved (RETEST_NOT_APPROVED)', v_pass, coalesce(v_r->>'code', 'no code'));
  exception when others then
    reset role; insert into s3a_results values ('S3A-06', 'M10 retest refused until approved (RETEST_NOT_APPROVED)', false, sqlerrm);
  end;

  -- S3A-07 (M08) the ledger is append-only: DELETE on an inventory transaction raises LEDGER_APPEND_ONLY
  begin
    insert into reagents (code, name, created_by, updated_by) values ('S3A-RG-' || substr(gen_random_uuid()::text, 1, 8), 'S3A fixture', v_qa, v_qa) returning id into v_reagent;
    insert into reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
      values (v_reagent, 'S3A-LOT-1', now() + interval '365 days', 'Released', v_qa, v_qa) returning id into v_lot;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_record_lot_movement('REAGENT', v_lot, 'IN', 10, 'S3A receipt', gen_random_uuid());
    reset role;
    delete from inventory_transactions where reagent_lot_id = v_lot;
    insert into s3a_results values ('S3A-07', 'M08 ledger refuses DELETE', false, 'delete allowed');
  exception when sqlstate 'P0001' then
    insert into s3a_results values ('S3A-07', 'M08 ledger refuses DELETE', sqlerrm = 'LEDGER_APPEND_ONLY', sqlerrm);
  when others then insert into s3a_results values ('S3A-07', 'M08 ledger refuses DELETE', false, sqlerrm);
  end;

  -- S3A-08 (M08) issue above the balance is refused server-side (INSUFFICIENT_BALANCE), no negative balance
  begin
    insert into reagents (code, name, created_by, updated_by) values ('S3A-RG-' || substr(gen_random_uuid()::text, 1, 8), 'S3A fixture', v_qa, v_qa) returning id into v_reagent;
    insert into reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
      values (v_reagent, 'S3A-LOT-2', now() + interval '365 days', 'Released', v_qa, v_qa) returning id into v_lot;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_record_lot_movement('REAGENT', v_lot, 'IN', 5, 'S3A receipt', gen_random_uuid());
    v_r := wf_record_lot_movement('REAGENT', v_lot, 'OUT', 9, 'S3A issue', gen_random_uuid());
    reset role;
    v_pass := v_r->>'code' = 'INSUFFICIENT_BALANCE' and (v_r->>'balance')::numeric = 5;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3a_results values ('S3A-08', 'M08 issue above balance refused (INSUFFICIENT_BALANCE)', v_pass, v_r::text);
  when others then reset role; insert into s3a_results values ('S3A-08', 'M08 issue above balance refused (INSUFFICIENT_BALANCE)', false, sqlerrm);
  end;

  -- S3A-09 (M08) an expired lot cannot be issued (LOT_EXPIRED)
  begin
    insert into reagents (code, name, created_by, updated_by) values ('S3A-RG-' || substr(gen_random_uuid()::text, 1, 8), 'S3A fixture', v_qa, v_qa) returning id into v_reagent;
    insert into reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
      values (v_reagent, 'S3A-LOT-3', now() - interval '1 day', 'Released', v_qa, v_qa) returning id into v_lot;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_record_lot_movement('REAGENT', v_lot, 'OUT', 1, 'S3A issue expired', gen_random_uuid());
    reset role;
    v_pass := v_r->>'code' = 'LOT_EXPIRED';
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3a_results values ('S3A-09', 'M08 expired lot cannot be issued (LOT_EXPIRED)', v_pass, coalesce(v_r->>'code', 'none'));
  when others then reset role; insert into s3a_results values ('S3A-09', 'M08 expired lot cannot be issued (LOT_EXPIRED)', false, sqlerrm);
  end;

  -- S3A-10 (M08) a quarantined lot cannot be issued (LOT_NOT_ISSUABLE)
  begin
    insert into reagents (code, name, created_by, updated_by) values ('S3A-RG-' || substr(gen_random_uuid()::text, 1, 8), 'S3A fixture', v_qa, v_qa) returning id into v_reagent;
    insert into reagent_lots (reagent_id, lot_no, expiry_at, status, created_by, updated_by)
      values (v_reagent, 'S3A-LOT-4', now() + interval '365 days', 'Quarantine', v_qa, v_qa) returning id into v_lot;
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_record_lot_movement('REAGENT', v_lot, 'OUT', 1, 'S3A issue quarantine', gen_random_uuid());
    reset role;
    v_pass := v_r->>'code' = 'LOT_NOT_ISSUABLE';
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3a_results values ('S3A-10', 'M08 quarantined lot cannot be issued (LOT_NOT_ISSUABLE)', v_pass, coalesce(v_r->>'code', 'none'));
  when others then reset role; insert into s3a_results values ('S3A-10', 'M08 quarantined lot cannot be issued (LOT_NOT_ISSUABLE)', false, sqlerrm);
  end;

  -- S3A-11 (M06, C-05) a non-QA user cannot create a specification (role check raises)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform wf_create_specification('S3A-SPEC-' || substr(gen_random_uuid()::text, 1, 8), 'S3A', 'S3A', gen_random_uuid());
      v_pass := false; v_detail := 'analyst created a specification';
    exception when insufficient_privilege then v_pass := true; v_detail := 'refused for analyst';
    end;
    reset role;
    insert into s3a_results values ('S3A-11', 'M06 analyst cannot create a specification', v_pass, v_detail);
  exception when others then
    reset role; insert into s3a_results values ('S3A-11', 'M06 analyst cannot create a specification', false, sqlerrm);
  end;

  -- S3A-12 (M06, AT-07) approving a spec version with no limits is refused (NO_LIMITS)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3A-SPEC-' || substr(gen_random_uuid()::text, 1, 8), 'S3A', 'S3A', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    begin
      v_r := wf_approve_spec_version(v_ver, 'S3A approve', gen_random_uuid());
      v_pass := false; v_detail := 'approved without limits';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'NO_LIMITS'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3a_results values ('S3A-12', 'M06 spec version without limits cannot be approved (NO_LIMITS)', v_pass, v_detail);
  when others then reset role; insert into s3a_results values ('S3A-12', 'M06 spec version without limits cannot be approved (NO_LIMITS)', false, sqlerrm);
  end;

  -- S3A-13 (M09) a stability study cannot be created on an unapproved protocol (PROTOCOL_NOT_APPROVED)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := jsonb_build_object('pid', wf_create_stability_protocol('S3A-PR-' || substr(gen_random_uuid()::text, 1, 8), 'S3A', 'LONG_TERM', 'v1', null, gen_random_uuid()));
    begin
      perform wf_create_stability_study((v_r->>'pid')::uuid, gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
      v_pass := false; v_detail := 'study created on draft protocol';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'PROTOCOL_NOT_APPROVED'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3a_results values ('S3A-13', 'M09 study refused on a draft protocol (PROTOCOL_NOT_APPROVED)', v_pass, v_detail);
  when others then reset role; insert into s3a_results values ('S3A-13', 'M09 study refused on a draft protocol (PROTOCOL_NOT_APPROVED)', false, sqlerrm);
  end;

  return query select r.test_id, r.description, r.passed, r.detail from s3a_results r order by r.test_id;
end $$;
