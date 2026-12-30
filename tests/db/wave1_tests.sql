-- Wave 1 database tests (DEC-64): T-DB-30..T-DB-51 (1A: 30..42; 1B: 43..51).
-- All data is created inside one block and rolled back (sentinel), so no test rows remain.
-- Calls go through the RPCs as the real test accounts (JWT sub = auth_user_id, role authenticated).

-- w1_reset was retired (DEC-65): tests use 'execute reset role' directly.
drop function if exists public.w1_reset();

create or replace function public.w1_as(p_username text) returns void language plpgsql as $$
declare aid uuid;
begin
  select auth_user_id into aid from public.users where username = p_username;
  if aid is null then raise exception 'NO_AUTH_USER:%', p_username; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', aid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function public.w1_add(t jsonb, p_id text, p_desc text, p_ok boolean, p_msg text)
returns jsonb language sql immutable as $$
  select t || jsonb_build_array(jsonb_build_object('id', p_id, 'desc', p_desc, 'ok', coalesce(p_ok, false), 'msg', coalesce(p_msg, '')))
$$;

create or replace function public.w1_new_request() returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  insert into public.test_requests (request_no, status)
  values ('TEST-W1-REQ-' || substr(gen_random_uuid()::text, 1, 8), 'Submitted') returning id into rid;
  return rid;
end $$;

create or replace function public.run_wave1_db_tests()
returns table(test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare
  ok boolean; msg text; r jsonb; t jsonb := '[]'::jsonb;
  v_prod uuid; v_batch uuid; v_batch_exp uuid; v_req uuid; v_loc uuid;
  v_s uuid; v_ver int; v_st text; v_ev uuid; v_qid uuid; v_corr jsonb; v_analyst uuid; v_qa uuid; v_q int; v_cust uuid;
  v_orig_before text; v_orig_after text; v_child text; v_user text; b boolean;
  v_rq uuid; v_corr_id uuid := gen_random_uuid(); v_qevent uuid; v_n int; v_doc uuid; v_key text; v_rq_req uuid; v_rq_ver int; v_rq_res jsonb;
  v_cnt bigint; v_cnt2 bigint;
begin
  begin
    select id into v_analyst from public.users where username = 'demo.analyst';
    select id into v_qa from public.users where username = 'demo.qa';
    insert into public.requesters (code, name) values ('TEST-W1-RQ-' || substr(gen_random_uuid()::text, 1, 8), 'TEST requester (SIMULATED)') returning id into v_rq;
    insert into public.products (code, name) values ('TEST-W1-PROD-' || substr(gen_random_uuid()::text, 1, 8), 'TEST W1 product (SIMULATED)') returning id into v_prod;
    insert into public.batches (product_id, batch_no, mfg_date, expiry_date)
      values (v_prod, 'TEST-W1-B1', current_date - 30, current_date + 365) returning id into v_batch;
    insert into public.batches (product_id, batch_no, mfg_date, expiry_date)
      values (v_prod, 'TEST-W1-BEXP', current_date - 400, current_date - 1) returning id into v_batch_exp;
    insert into public.test_requests (request_no, status)
      values ('TEST-W1-REQ-' || substr(gen_random_uuid()::text, 1, 8), 'Submitted') returning id into v_req;
    insert into public.locations (code, type) values ('TEST-W1-LOC-' || substr(gen_random_uuid()::text, 1, 8), 'storage')
      returning id into v_loc;

    -- T-DB-30 (AT-01) receive creates a Received sample, a RECEIVED custody event and an audit row with correlation id
    ok := false; msg := null;
    begin
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-30');
      execute 'reset role';
      v_s := (r->>'sample_id')::uuid;
      ok := (r->>'status') = 'Received'
        and (r->>'sample_no') ~ '^SMP-[0-9]{4}-[0-9]{5}$'
        and exists (select 1 from public.custody_events where sample_id = v_s and event_type = 'RECEIVED')
        and exists (select 1 from public.audit_events where action = 'SAMPLE_RECEIVED' and entity = 'samples:' || v_s and correlation_id is not null);
      msg := 'sample_no=' || (r->>'sample_no');
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-30', 'AT-01: receive creates a Received sample, RECEIVED custody event and audit row with correlation id', ok, msg);

    -- T-DB-31 (AT-13, AT-33) an AUDITOR (view/export only) is refused by the server (FORBIDDEN:create)
    ok := false; msg := null;
    begin
      perform public.w1_as('test.auditor');
      perform public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 5, 'mg', 'Seal_Intact', v_loc);
      execute 'reset role';
      msg := 'no error';
    exception when others then
      execute 'reset role';
      ok := sqlerrm like 'FORBIDDEN:create%'; msg := sqlstate || ' ' || sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-31', 'AT-13/AT-33: AUDITOR is refused the receive RPC on the server', ok, msg);

    -- T-DB-32 (FR-002) same product+batch+request needs a justification; with one it gets a new sample_no
    ok := false; msg := null;
    begin
      perform public.w1_as('test.reception');
      begin
        perform public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 5, 'mg', 'Seal_Intact', v_loc);
        msg := 'duplicate accepted without justification';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'DUPLICATE_INTAKE%';
      end;
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 5, 'mg', 'Seal_Intact', v_loc, 'second container from same lot', 'W1 T-DB-32');
      execute 'reset role';
      ok := ok and (r->>'status') = 'Received' and (r->>'sample_no') is not null;
      msg := msg || ' | with justification: ' || (r->>'sample_no');
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-32', 'FR-002: duplicate intake needs a justification; with one a new sample_no is issued', ok, msg);

    -- T-DB-33 (AT-02) accept blocked by a broken seal; reject needs a written reason; decision audited
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Broken', v_loc, null, 'W1 T-DB-33');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      begin
        perform public.wf_set_sample_status(v_s, v_ver, 'Accepted');
        msg := 'accepted with broken seal';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'ACCEPT_BLOCKED:%valid_container%';
      end;
      begin
        perform public.wf_set_sample_status(v_s, v_ver, 'Rejected', '   ');
        ok := false;
      exception when others then ok := ok and sqlerrm like 'REASON_REQUIRED%';
      end;
      r := public.wf_set_sample_status(v_s, v_ver, 'Rejected', 'Seal broken on arrival (W1 test)');
      execute 'reset role';
      select status into v_st from public.samples where id = v_s;
      ok := ok and v_st = 'Rejected' and exists (select 1 from public.audit_events where action = 'SAMPLE_STATUS' and entity = 'samples:' || v_s);
      msg := msg || ' | status=' || v_st;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-33', 'AT-02: accept blocked by a broken seal; reject needs a reason; decision audited', ok, msg);

    -- T-DB-34 (AT-02) a Rejected sample cannot be accepted, moved or split
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, 'closed-sample check', 'W1 T-DB-34');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Rejected', 'W1 closed check');
      select version into v_ver from public.samples where id = v_s;
      ok := true; msg := '';
      begin perform public.wf_set_sample_status(v_s, v_ver, 'Accepted'); ok := false; msg := msg || 'accepted; ';
      exception when others then msg := msg || sqlerrm || '; '; ok := ok and sqlerrm like 'ILLEGAL_TRANSITION%';
      end;
      begin perform public.wf_move_sample(v_s, v_ver, v_loc, 'move'); ok := false; msg := msg || 'moved; ';
      exception when others then msg := msg || sqlerrm || '; '; ok := ok and sqlerrm like 'SAMPLE_CLOSED%';
      end;
      begin perform public.wf_create_aliquot(v_s, v_ver, 1, 'mg', 'x'); ok := false; msg := msg || 'aliquot created';
      exception when others then msg := msg || sqlerrm; ok := ok and sqlerrm like 'ALIQUOT_NOT_ALLOWED%';
      end;
      execute 'reset role';
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-34', 'AT-02: a Rejected sample cannot be accepted, moved or split', ok, msg);

    -- T-DB-35 (BR-02, PG-SMP-ACCESSION) an expired batch blocks acceptance
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch_exp, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-35');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      begin
        perform public.wf_set_sample_status(v_s, v_ver, 'Accepted');
        msg := 'accepted expired batch';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'ACCEPT_BLOCKED:%batch_expired%';
      end;
      execute 'reset role';
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-35', 'BR-02: expired batch blocks acceptance (batch_expired)', ok, msg);

    -- T-DB-36 (AT-30) handover; only the recipient acknowledges (NOT_RECIPIENT otherwise); recipient becomes custodian
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-36');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_handover_custody(v_s, v_ver, v_analyst, v_loc, 'Seal_Intact', 'to analyst (W1 test)');
      v_ev := (r->>'event_id')::uuid;
      begin
        perform public.wf_acknowledge_custody(v_ev, 'Seal_Intact', null, null);
        msg := 'non-recipient acknowledged';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'NOT_RECIPIENT%';
      end;
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      r := public.wf_acknowledge_custody(v_ev, 'Seal_Intact', null, 'received (W1 test)');
      execute 'reset role';
      select custodian into v_cust from public.wf_custody_state(v_s);
      ok := ok and (r->>'nonconformance')::boolean = false and v_cust = v_analyst
        and (select status from public.samples where id = v_s) = 'Received';
      msg := msg || ' | custodian=analyst:' || (v_cust = v_analyst)::text;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-36', 'AT-30: handover recorded; only the recipient acknowledges; recipient becomes custodian', ok, msg);

    -- T-DB-37 (AT-32) recipient reports a seal mismatch: quality event opened, linked, sample On_Hold
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-37');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_handover_custody(v_s, v_ver, v_analyst, v_loc, 'Seal_Intact', 'W1 T-DB-37 handover');
      v_ev := (r->>'event_id')::uuid;
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      r := public.wf_acknowledge_custody(v_ev, 'Seal_Broken', 'SEAL_BROKEN', 'seal found broken (W1 test)');
      execute 'reset role';
      v_qid := (r->>'quality_event_id')::uuid;
      select status into v_st from public.samples where id = v_s;
      ok := (r->>'nonconformance')::boolean = true and v_st = 'On_Hold'
        and exists (select 1 from public.quality_events q where q.id = v_qid and q.type = 'CUSTODY_NONCONFORMANCE' and q.status = 'Open' and q.sample_id = v_s)
        and exists (select 1 from public.custody_nonconformance_links l where l.quality_event_id = v_qid and l.sample_id = v_s);
      msg := 'sample_status=' || v_st;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-37', 'AT-32: seal mismatch opens a linked quality event and puts the sample On_Hold', ok, msg);

    -- T-DB-38 (AT-31) correction is a new linked event with a mandatory reason; original event unchanged; needs review
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-38');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_handover_custody(v_s, v_ver, v_analyst, v_loc, 'Seal_Intact', 'W1 T-DB-38 handover');
      v_ev := (r->>'event_id')::uuid;
      begin perform public.wf_correct_custody_event(v_ev, 'x'); msg := 'correction by reception';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'FORBIDDEN:review%';
      end;
      execute 'reset role';
      perform public.w1_as('demo.qa');
      begin perform public.wf_correct_custody_event(v_ev, '  '); ok := false; msg := msg || ' | blank reason accepted';
      exception when others then ok := ok and sqlerrm like 'REASON_REQUIRED%'; msg := msg || ' | ' || sqlerrm;
      end;
      execute 'reset role';
      select notes into v_orig_before from public.custody_events where id = v_ev;
      perform public.w1_as('demo.qa');
      v_corr := public.wf_correct_custody_event(v_ev, 'handover recorded with wrong location (W1 test)');
      execute 'reset role';
      select notes into v_orig_after from public.custody_events where id = v_ev;
      ok := ok and v_orig_before is not distinct from v_orig_after
        and exists (select 1 from public.custody_event_corrections c where c.original_event_id = v_ev
                    and c.correction_event_id = (v_corr->>'correction_event_id')::uuid);
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-38', 'AT-31: correction is a linked new event; reason mandatory; review only; original unchanged', ok, msg);

    -- T-DB-39 optimistic locking: a stale version is refused with 40001 (HTTP 409 at the API)
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-39');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      begin
        perform public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
        msg := 'stale version accepted';
      exception when others then msg := sqlstate || ' ' || sqlerrm; ok := sqlstate = '40001';
      end;
      execute 'reset role';
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-39', 'Optimistic lock: stale version refused with 40001 (VERSION_CONFLICT)', ok, msg);

    -- T-DB-40 (AT-01/PG-SMP-ALIQUOTS) split from an accepted sample; quantity limit and parent balance enforced
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-40');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Accepted');
      select version into v_ver from public.samples where id = v_s;
      begin perform public.wf_create_aliquot(v_s, v_ver, 11, 'mg', 'too much'); msg := 'oversized aliquot created';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'INSUFFICIENT_QUANTITY%';
      end;
      r := public.wf_create_aliquot(v_s, v_ver, 4, 'mg', 'retain (W1 test)');
      execute 'reset role';
      v_child := r->>'child_sample_no';
      ok := ok and v_child like '%-A01'
        and (select quantity from public.sample_containers where sample_id = v_s) = 6;
      msg := msg || ' | child=' || v_child;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-40', 'Aliquot: quantity over the container balance refused; valid split debits the parent', ok, msg);

    -- T-DB-41 (AT-13) helpers are not executable by app roles; RPCs are executable by authenticated only
    ok := (not has_function_privilege('authenticated', 'public.wf_audit(text,text,text,jsonb,uuid)', 'execute'))
      and (not has_function_privilege('anon', 'public.wf_require(text)', 'execute'))
      and (not has_function_privilege('authenticated', 'public.wf_lock_sample(uuid,integer)', 'execute'))
      and has_function_privilege('authenticated', 'public.wf_receive_sample(uuid,text,uuid,uuid,numeric,text,text,uuid,text,text,uuid)', 'execute');
    msg := 'helpers closed, RPC open to authenticated';
    t := public.w1_add(t, 'T-DB-41', 'AT-13: helper functions closed to app roles; write RPCs open to authenticated only', ok, msg);

    -- T-DB-42 (DEC-58) the five derived-role test accounts cannot hold approve_sign (checked as each account)
    ok := true; msg := '';
    begin
      for v_user in select unnest(array['test.auditor','test.instrument-officer','test.inventory-officer','test.training-coordinator','test.ai-service']) loop
        perform public.w1_as(v_user);
        b := public.has_perm('approve_sign');
        execute 'reset role';
        if b then ok := false; end if;
        msg := msg || v_user || '=' || b::text || ' ';
      end loop;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-42', 'DEC-58: the five derived-role test accounts have no approve_sign', ok, trim(msg));


    -- T-DB-43 (AT-31 support, DEC-65) the correlation id is stored in its own column; reason holds only the human text
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-43');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession', null, v_corr_id);
      execute 'reset role';
      ok := exists (select 1 from public.audit_events where action = 'SAMPLE_STATUS' and entity = 'samples:' || v_s
                    and correlation_id = v_corr_id and reason is null);
      msg := 'correlation_id matches=' || ok::text;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-43', 'DEC-65: audit row carries the correlation id in its own column (reason stays plain text)', ok, msg);

    -- T-DB-44 (AT-02) rejection notifies QA_OFFICER in the same transaction
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-44');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Rejected', 'notify test (W1)');
      execute 'reset role';
      ok := exists (select 1 from public.notifications n where n.type = 'SAMPLE_REJECTED' and n.payload_ref = v_s::text and n.recipient_id = v_qa and n.status = 'Unread');
      msg := 'qa notified=' || ok::text;
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-44', 'AT-02: rejection creates an unread notification for the QA officer', ok, msg);

    -- T-DB-45 (AT-32) seal mismatch notifies QA; unknown condition code refused; known code accepted
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-45');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_handover_custody(v_s, v_ver, v_analyst, v_loc, 'Seal_Intact', 'W1 T-DB-45 handover');
      v_ev := (r->>'event_id')::uuid;
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      begin
        perform public.wf_acknowledge_custody(v_ev, 'Seal_Intact', 'NOT_A_CODE', null);
        msg := 'unknown code accepted';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'UNKNOWN_CONDITION_CODE%';
      end;
      r := public.wf_acknowledge_custody(v_ev, 'Seal_Broken', 'SEAL_BROKEN', 'seal broken (W1 T-DB-45)');
      execute 'reset role';
      v_qevent := (r->>'quality_event_id')::uuid;
      ok := ok and exists (select 1 from public.notifications n where n.type = 'CUSTODY_NONCONFORMANCE'
                           and n.payload_ref = v_qevent::text and n.recipient_id = v_qa);
      msg := msg || ' | qa notified=' || ok::text;
    exception when others then msg := msg || ' | ' || sqlerrm; ok := false; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-45', 'AT-32: unknown condition code refused; seal mismatch notifies QA with the quality event id', ok, trim(msg));

    -- T-DB-46 (DEC-65) evidence: SHA-256 format, key scope, object existence, then a valid link
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-46');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      v_key := 'evidence/' || v_s::text || '/w1-test.pdf';
      execute 'reset role';
      insert into storage.objects (bucket_id, name) values ('sbdma-files', v_key);
      perform public.w1_as('test.reception');
      begin perform public.wf_attach_evidence(v_s, v_ver, 'bad hash', v_key, 'XYZ'); msg := 'bad hash accepted';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'INVALID_HASH%';
      end;
      begin perform public.wf_attach_evidence(v_s, v_ver, 'wrong key', 'evidence/other/x.pdf', repeat('a', 64)); ok := false; msg := msg || ' | outside key accepted';
      exception when others then ok := ok and sqlerrm like 'KEY_OUTSIDE_SAMPLE%'; msg := msg || ' | ' || sqlerrm;
      end;
      begin perform public.wf_attach_evidence(v_s, v_ver, 'missing', 'evidence/' || v_s::text || '/missing.pdf', repeat('a', 64)); ok := false; msg := msg || ' | missing object accepted';
      exception when others then ok := ok and sqlerrm like 'OBJECT_NOT_FOUND%'; msg := msg || ' | ' || sqlerrm;
      end;
      v_doc := (public.wf_attach_evidence(v_s, v_ver, 'Seal photo (W1 test)', v_key, repeat('b', 64))->>'document_id')::uuid;
      execute 'reset role';
      ok := ok and exists (select 1 from public.documents d where d.id = v_doc and d.content_hash = repeat('b', 64) and d.storage_key = v_key)
            and exists (select 1 from public.sample_evidence_links l where l.sample_id = v_s and l.document_id = v_doc);
      msg := msg || ' | valid link=' || ok::text;
    exception when others then ok := false; msg := msg || ' | ' || sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-46', 'DEC-65: evidence needs a 64-hex SHA-256, a key under the sample, an existing object; valid link stored', ok, trim(msg));

    -- T-DB-47 (DEC-65) storage: authenticated may write evidence/ keys only (edit permission)
    ok := false; msg := null;
    begin
      perform public.w1_as('test.reception');
      begin
        insert into storage.objects (bucket_id, name) values ('sbdma-files', 'other/not-evidence.pdf');
        ok := false; msg := 'write outside evidence/ allowed';
      exception when others then ok := sqlerrm like '%row-level security%'; msg := sqlerrm;
      end;
      begin
        insert into storage.objects (bucket_id, name) values ('sbdma-files', 'evidence/w1-policy-check.pdf');
        ok := ok and true; msg := msg || ' | evidence/ write allowed for reception';
      exception when others then ok := false; msg := msg || ' | evidence write refused: ' || sqlerrm;
      end;
      execute 'reset role';
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-47', 'DEC-65 storage policy: writes limited to evidence/ keys and edit permission', ok, trim(msg));

    -- T-DB-48 (DEC-65) request: create as Draft, submit once, stale version refused, second submit refused
    ok := false; msg := null;
    begin
      perform public.w1_as('test.reception');
      v_rq_res := public.wf_create_request(v_rq, 'W1 T-DB-48 request');
      v_rq_req := (v_rq_res->>'request_id')::uuid;
      ok := (v_rq_res->>'status') = 'Draft' and (v_rq_res->>'request_no') ~ '^REQ-[0-9]{4}-[0-9]{5}$';
      select version into v_rq_ver from public.test_requests where id = v_rq_req;
      begin perform public.wf_submit_request(v_rq_req, v_rq_ver - 1); ok := false; msg := 'stale version accepted';
      exception when others then ok := ok and sqlstate = '40001'; msg := sqlerrm;
      end;
      v_rq_res := public.wf_submit_request(v_rq_req, v_rq_ver);
      ok := ok and (v_rq_res->>'status') = 'Submitted';
      begin perform public.wf_submit_request(v_rq_req, v_rq_ver + 1); ok := false; msg := msg || ' | resubmit accepted';
      exception when others then ok := ok and sqlerrm like 'ILLEGAL_TRANSITION%'; msg := msg || ' | ' || sqlerrm;
      end;
      execute 'reset role';
    exception when others then ok := false; msg := sqlerrm; execute 'reset role';
    end;
    t := public.w1_add(t, 'T-DB-48', 'DEC-65: request is created as Draft and submitted once; stale version refused', ok, trim(msg));

    -- T-DB-49 (AT-13) an AUDITOR cannot create requests (server-side)
    ok := false; msg := null;
    begin
      perform public.w1_as('test.auditor');
      perform public.wf_create_request(v_rq, 'should be refused');
      msg := 'created';
      execute 'reset role';
    exception when others then
      execute 'reset role';
      ok := sqlerrm like 'FORBIDDEN:create%'; msg := sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-49', 'AT-13: AUDITOR is refused request creation on the server', ok, msg);


    -- T-DB-50 (AT-33) an ANALYST holds create/edit but may not receive samples (spec: RECEPTION_OFFICER only)
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      perform public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 5, 'mg', 'Seal_Intact', v_loc);
      msg := 'analyst received a sample';
      execute 'reset role';
    exception when others then
      execute 'reset role';
      ok := sqlerrm like 'FORBIDDEN_ROLE%'; msg := sqlstate || ' ' || sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-50', 'AT-33: ANALYST holds create but is refused receiving (role gate FORBIDDEN_ROLE)', ok, msg);

    -- T-DB-51 (AT-33) an ANALYST holds edit but may not accept a sample (spec: reception and department manager)
    ok := false; msg := null;
    begin
      v_req := public.w1_new_request();
      execute 'reset role';
      perform public.w1_as('test.reception');
      r := public.wf_receive_sample(v_req, 'finished product', v_prod, v_batch, 10, 'mg', 'Seal_Intact', v_loc, null, 'W1 T-DB-51');
      v_s := (r->>'sample_id')::uuid;
      select version into v_ver from public.samples where id = v_s;
      r := public.wf_set_sample_status(v_s, v_ver, 'Under_Accession');
      select version into v_ver from public.samples where id = v_s;
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      begin
        perform public.wf_set_sample_status(v_s, v_ver, 'Accepted');
        msg := 'analyst accepted a sample';
      exception when others then msg := sqlerrm; ok := sqlerrm like 'FORBIDDEN_ROLE%';
      end;
      execute 'reset role';
    exception when others then
      execute 'reset role';
      ok := false; msg := msg || ' | ' || sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-51', 'AT-33: ANALYST holds edit but is refused accepting a sample (role gate)', ok, trim(msg));

    -- T-DB-52 (BR-15) an ANALYST cannot read requester identities; reception can (migration 0017)
    ok := false; msg := null;
    begin
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      select count(*) into v_cnt from public.requesters;
      execute 'reset role';
      perform public.w1_as('test.reception');
      select count(*) into v_cnt2 from public.requesters;
      execute 'reset role';
      ok := v_cnt = 0 and v_cnt2 >= 1; msg := 'analyst=' || v_cnt || ' reception=' || v_cnt2;
    exception when others then execute 'reset role'; ok := false; msg := sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-52', 'BR-15: ANALYST sees no requester rows; reception sees them (0017 policies)', ok, msg);

    -- T-DB-53 an anonymous caller cannot read custody events (no grant, refused)
    ok := false; msg := null;
    begin
      execute 'reset role';
      execute 'set local role anon';
      begin
        perform 1 from public.custody_events limit 1;
        msg := 'anon read succeeded';
      exception when insufficient_privilege then ok := true; msg := 'permission denied (expected)';
      end;
      execute 'reset role';
    exception when others then execute 'reset role'; ok := false; msg := msg || ' | ' || sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-53', 'AT-13: anonymous caller refused on custody_events (no grant)', ok, msg);

    -- T-DB-54 an ANALYST sees only custody events where they are sender or recipient (0017 policy present and effective)
    ok := false; msg := null;
    begin
      execute 'reset role';
      perform public.w1_as('demo.analyst');
      select count(*) into v_cnt from public.custody_events
        where to_user_id is distinct from public.current_app_user_id()
          and from_user_id is distinct from public.current_app_user_id();
      execute 'reset role';
      ok := v_cnt = 0 and exists (select 1 from pg_policies where schemaname='public' and tablename='custody_events' and cmd='SELECT');
      msg := 'foreign events visible to analyst=' || v_cnt;
    exception when others then execute 'reset role'; ok := false; msg := sqlerrm;
    end;
    t := public.w1_add(t, 'T-DB-54', 'AT-33: ANALYST sees no custody events of other users (0017 policy)', ok, msg);

    raise exception 'W1-ROLLBACK';
  exception when others then
    if sqlerrm <> 'W1-ROLLBACK' then
      t := public.w1_add(t, 'T-DB-00', 'Wave 1 setup', false, sqlerrm);
    end if;
  end;
  return query select x->>'id', x->>'desc', (x->>'ok')::boolean, x->>'msg' from jsonb_array_elements(t) x;
end $$;

-- Test helpers are for the test runner only (run as the database owner). App roles must not reach them.
revoke all on function public.w1_as(text) from public, anon, authenticated;
revoke all on function public.w1_add(jsonb, text, text, boolean, text) from public, anon, authenticated;
revoke all on function public.w1_new_request() from public, anon, authenticated;
revoke all on function public.run_wave1_db_tests() from public, anon, authenticated;
-- The test runner connects as postgres (not superuser, not owner of these helpers); give it explicit execute.
grant execute on function public.w1_as(text), public.w1_add(jsonb, text, text, boolean, text),
  public.w1_new_request(), public.run_wave1_db_tests() to postgres;
