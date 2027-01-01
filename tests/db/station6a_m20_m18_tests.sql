-- Station 6A behaviour tests for migrations 0053 (M20), 0054 (M18) and 0055 (SoD anon revoke). DEC-101/DEC-102/DEC-103.
-- Harness: s6a_m20_m18_case() does every fixture write and every test call, then raises P9001 with the results,
-- so all writes roll back (same pattern as station5b / station6a). run_station6a_m20_m18_db_tests() parses the results.
-- Installed and run by tools/run_db_suites.py; the harness routines are dropped in the runner's finally block.

create or replace function public.s6a_m20_m18_case() returns void language plpgsql as $$
declare
  v_out text := '';
  v_t text; v_t2 text; v_t3 text; v_t4 text; v_j jsonb; v_n integer; v_b integer; v_a integer; v_s text; v_g integer;
  u_an uuid; a_an uuid; u_qa uuid; a_qa uuid; a_rec uuid; a_aud uuid; a_dm uuid;
  d_an uuid; d_qa uuid; d_rev uuid; q_an uuid; q_qa uuid; c_an uuid; c_qa uuid;
  doc uuid; src_all uuid; src_qa uuid; oos uuid; sess_an uuid; sess_qa uuid; m_an uuid; pdf uuid;
begin
  -- Fixture users (postgres)
  select id, auth_user_id into u_an, a_an from public.users where username = 'demo.analyst';
  select id, auth_user_id into u_qa, a_qa from public.users where username = 'demo.qa';
  select auth_user_id into a_rec from public.users where username = 'test.reception';
  select auth_user_id into a_aud from public.users where username = 'test.auditor';
  select auth_user_id into a_dm from public.users where username = 'test.dept-manager';
  select d.id into doc from public.documents d order by d.created_at nulls last limit 1;
  select o.id into oos from public.oos_cases o order by o.created_at nulls last limit 1;

  -- Fixture rows (rolled back)
  insert into public.offline_policy_rules (role_id, operation, data_class, offline_mode, max_age, wipe_on_logout)
    select r.id, 'RECORD_DRAFT', 'ELN_DRAFT', 'DRAFT_ONLY', 60, true from public.roles r where r.code in ('ANALYST', 'QA_OFFICER');
  insert into public.sync_devices (user_id, device_fingerprint, registered_at, last_seen_at, status)
    values (u_an, 'S6A-DEV-ANALYST', now(), now(), 'ACTIVE') returning id into d_an;
  insert into public.sync_devices (user_id, device_fingerprint, registered_at, last_seen_at, status)
    values (u_qa, 'S6A-DEV-QA', now(), now(), 'ACTIVE') returning id into d_qa;
  insert into public.sync_devices (user_id, device_fingerprint, registered_at, last_seen_at, status)
    values ((select id from public.users where username = 'test.reception'), 'S6A-DEV-REVOKE', now(), now(), 'ACTIVE') returning id into d_rev;
  insert into public.sync_queue_items (device_id, entity_type, entity_id, operation, payload_ref, idempotency_key, client_version, queued_at, retry_count, status)
    values (d_qa, 'SAMPLE', 'S6A-QA-E1', 'RECORD_DRAFT', 'ref', 'S6A-KEY-QA-0001', 'v1', now(), 0, 'CONFLICT') returning id into q_qa;
  insert into public.sync_conflicts (queue_item_id, server_version, client_version, conflict_type, resolution_status)
    values (q_qa, 's1', 'v1', 'S6A', 'OPEN') returning id into c_qa;
  insert into public.ai_sources (document_id, source_version_id, classification, access_scope, indexing_status)
    values (doc, 'S6A-ALL', 'INTERNAL', 'ALL_ROLES', 'INDEXED') returning id into src_all;
  insert into public.ai_sources (document_id, source_version_id, classification, access_scope, indexing_status)
    values (doc, 'S6A-QA', 'INTERNAL', 'QA_ONLY', 'INDEXED') returning id into src_qa;
  insert into public.ai_chunks (source_id, page_number, section_path, chunk_text_ref) values (src_all, '1', 'S6A-SEC-ALL', 'S6A-ALLTOKEN text');
  insert into public.ai_chunks (source_id, page_number, section_path, chunk_text_ref) values (src_qa, '2', 'S6A-SEC-QA', 'S6A-QATOKEN text');

  -- S6A-31: policy refusals. QA cannot make a prohibited operation offline; ANALYST cannot write policy at all.
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_off_set_policy_rule('ANALYST', 'ESIGN', 'X', 'READ_CACHE', 60, true); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_off_set_policy_rule('ANALYST', 'RECORD_DRAFT', 'ELN_DRAFT', 'DRAFT_ONLY', 60, true); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-31:' || case when v_t = 'ERR:42501' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [' || v_t || ',' || v_t2 || '] ';

  -- S6A-32: prohibited operation while offline is refused and logged (one new sync_audit_events row).
  execute 'reset role'; select count(*) into v_b from public.sync_audit_events; execute 'set local role authenticated';
  begin v_j := public.wf6_off_enqueue(d_an, 'SAMPLE', 'S6A-E-ESIGN', 'ESIGN', 'ref', 'S6A-KEY-ESIGN-1', 'v1', true); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  execute 'reset role'; select count(*) into v_a from public.sync_audit_events; execute 'set local role authenticated';
  v_out := v_out || 'S6A-32:' || case when v_t = 'OFFLINE_OPERATION_PROHIBITED' and v_a - v_b = 1 then 'PASS' else 'FAIL' end || ' [' || v_t || ',delta=' || (v_a - v_b) || '] ';

  -- S6A-33: allowed offline operation is queued; no audit row from the gate.
  execute 'reset role'; select count(*) into v_b from public.sync_queue_items; select count(*) into v_n from public.sync_audit_events; execute 'set local role authenticated';
  begin v_j := public.wf6_off_enqueue(d_an, 'SAMPLE', 'S6A-E1', 'RECORD_DRAFT', 'ref', 'S6A-KEY-0001', 'v1', true); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  execute 'reset role'; select count(*) into v_a from public.sync_queue_items; select count(*) into v_s from public.sync_audit_events; execute 'set local role authenticated';
  v_out := v_out || 'S6A-33:' || case when v_t = 'QUEUED' and v_a - v_b = 1 and (v_s::integer - v_n) = 0 then 'PASS' else 'FAIL' end || ' [' || v_t || '] ';
  q_an := (v_j->>'queue_item_id')::uuid;

  -- S6A-34: same idempotency key returns DUPLICATE, no second row.
  begin v_j := public.wf6_off_enqueue(d_an, 'SAMPLE', 'S6A-E1', 'RECORD_DRAFT', 'ref', 'S6A-KEY-0001', 'v1', true); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-34:' || case when v_t = 'DUPLICATE' then 'PASS' else 'FAIL' end || ' [' || v_t || '] ';

  -- S6A-35: a device that is not the caller's is refused.
  begin v_j := public.wf6_off_enqueue(d_qa, 'SAMPLE', 'S6A-E2', 'RECORD_DRAFT', 'ref', 'S6A-KEY-0002', 'v1', true); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-35:' || case when v_t = 'DEVICE_NOT_OWNED' then 'PASS' else 'FAIL' end || ' [' || v_t || '] ';

  -- S6A-36: sync outcomes. Failed, retried, then conflict. A non-owner cannot record an outcome.
  begin v_j := public.wf6_off_record_sync_result(q_an, 'FAILED_TRANSIENT', 'net timeout'); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin v_j := public.wf6_off_retry_failed(q_an); v_t2 := v_j->>'status';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_rec, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_off_record_sync_result(q_an, 'SYNCED', 'spoof'); v_t3 := v_j->>'status';
  exception when others then v_t3 := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_off_record_sync_result(q_an, 'CONFLICT', 'version mismatch', 'srv-7'); v_t4 := v_j->>'status';
  exception when others then v_t4 := 'ERR:' || sqlstate; end;
  c_an := (v_j->>'conflict_id')::uuid;
  v_out := v_out || 'S6A-36:' || case when v_t = 'FAILED_TRANSIENT' and v_t2 = 'QUEUED' and v_t3 = 'NOT_OWNER' and v_t4 = 'CONFLICT' and c_an is not null then 'PASS' else 'FAIL' end
    || ' [' || v_t || ',' || v_t2 || ',' || v_t3 || ',' || v_t4 || '] ';

  -- S6A-37: owner proposes; DEPT_MANAGER approves (not the proposer); queue item returns to QUEUED; ANALYST cannot decide.
  begin v_j := public.wf6_off_propose_conflict_resolution(c_an, 'KEEP_CLIENT'); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin v_t4 := 'ERR:none'; perform public.wf6_off_decide_conflict(c_an, 'APPROVED'); v_t4 := 'OK';
  exception when others then v_t4 := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_dm, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_off_decide_conflict(c_an, 'APPROVED'); v_t2 := v_j->>'status';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  execute 'reset role'; select status into v_s from public.sync_queue_items where id = q_an; execute 'set local role authenticated';
  v_out := v_out || 'S6A-37:' || case when v_t = 'PROPOSED' and v_t4 = 'ERR:42501' and v_t2 = 'APPROVED' and v_s = 'QUEUED' then 'PASS' else 'FAIL' end
    || ' [' || v_t || ',analyst=' || v_t4 || ',dm=' || v_t2 || ',queue=' || coalesce(v_s, 'NULL') || '] ';

  -- S6A-38: SoD. QA_OFFICER proposes on a QA-owned conflict and then tries to approve it: refused.
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_off_propose_conflict_resolution(c_qa, 'KEEP_SERVER'); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin v_j := public.wf6_off_decide_conflict(c_qa, 'APPROVED'); v_t2 := v_j->>'status';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-38:' || case when v_t = 'PROPOSED' and v_t2 = 'SELF_APPROVAL_FORBIDDEN' then 'PASS' else 'FAIL' end || ' [' || v_t || ',' || v_t2 || '] ';

  -- S6A-39: history. Owner sees own device; a reception user does not see the analyst device.
  perform set_config('request.jwt.claims', json_build_object('sub', a_rec, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin select count(*) into v_b from public.wf6_off_list_history(d_an); exception when others then v_b := -1; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin select count(*) into v_a from public.wf6_off_list_history(d_an); exception when others then v_a := -1; end;
  v_out := v_out || 'S6A-39:' || case when v_b = 0 and v_a > 0 then 'PASS' else 'FAIL' end || ' [reception=' || v_b || ',owner=' || v_a || '] ';

  -- S6A-40: cache eligibility. ANALYST sees its cached rule. AUDITOR is refused.
  begin select count(*) into v_a from public.wf6_off_cache_eligibility(); exception when others then v_a := -1; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_aud, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_off_cache_eligibility(); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-40:' || case when v_a >= 1 and v_t = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [analyst=' || v_a || ',auditor=' || v_t || '] ';

  -- S6A-41: device revocation. AUDITOR refused; QA_OFFICER revokes and the row is REVOKED.
  begin perform public.wf6_off_revoke_device(d_rev); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_off_revoke_device(d_rev); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  execute 'reset role'; select status into v_s from public.sync_devices where id = d_rev; execute 'set local role authenticated';
  v_out := v_out || 'S6A-41:' || case when v_t = 'ERR:42501' and v_t2 = 'OK' and v_s = 'REVOKED' then 'PASS' else 'FAIL' end || ' [auditor=' || v_t || ',qa=' || v_t2 || ',status=' || coalesce(v_s, 'NULL') || '] ';

  -- S6A-42: M18 retrieval respects source ACL. ANALYST cites ALL_ROLES only; QA_OFFICER also cites QA_ONLY.
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin sess_an := public.wf6_ai_start_session('S6A analyst session'); v_t := 'OK'; exception when others then v_t := 'ERR:' || sqlstate; end;
  begin v_j := public.wf6_ai_ask(sess_an, 'S6A-ALLTOKEN'); v_t2 := (v_j->>'status') || ':' || (v_j->>'citations'); m_an := (v_j->>'message_id')::uuid;
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  begin v_j := public.wf6_ai_ask(sess_an, 'S6A-QATOKEN'); v_t3 := v_j->>'status';
  exception when others then v_t3 := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin sess_qa := public.wf6_ai_start_session('S6A qa session'); exception when others then sess_qa := null; end;
  begin v_j := public.wf6_ai_ask(sess_qa, 'S6A-QATOKEN'); v_t4 := v_j->>'status';
  exception when others then v_t4 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-42:' || case when v_t2 = 'CITED:1' and v_t3 = 'NO_VISIBLE_SOURCE' and v_t4 = 'CITED' then 'PASS' else 'FAIL' end
    || ' [analyst_all=' || v_t2 || ',analyst_qa=' || v_t3 || ',qa_qa=' || v_t4 || '] ';

  -- S6A-43: feedback only on own assistant answers. QA_OFFICER cannot rate the analyst's answer.
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := jsonb_build_object('id', public.wf6_ai_submit_feedback(m_an, 'USEFUL', null, 'ok')); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_ai_submit_feedback(m_an, 'NOT_USEFUL', null, 'x'); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-43:' || case when v_t = 'OK' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [own=' || v_t || ',other=' || v_t2 || '] ';

  -- S6A-44: PDF drafts. RECEPTION_OFFICER saves a non-binding draft; ANALYST is refused; QA_OFFICER rejects it.
  perform set_config('request.jwt.claims', json_build_object('sub', a_rec, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_ai_save_pdf_draft('S6A-CoA-1', '{"lot":"X1","assay":"99.1"}'::jsonb, 'S6A reason'); v_t := v_j->>'status'; pdf := (v_j->>'draft_id')::uuid;
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_ai_save_pdf_draft('S6A-CoA-2', '{"lot":"X2"}'::jsonb, 'S6A reason'); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_ai_reject_pdf_draft(pdf); v_t3 := 'OK';
  exception when others then v_t3 := 'ERR:' || sqlstate; end;
  execute 'reset role'; select (is_binding::text || '/' || review_status) into v_s from public.ai_pdf_extractions where id = pdf; execute 'set local role authenticated';
  v_out := v_out || 'S6A-44:' || case when v_t = 'DRAFT_SAVED_PENDING_HUMAN_REVIEW' and v_t2 = 'ERR:42501' and v_t3 = 'OK' and v_s = 'false/REJECTED' then 'PASS' else 'FAIL' end
    || ' [save=' || v_t || ',analyst=' || v_t2 || ',reject=' || v_t3 || ',row=' || coalesce(v_s, 'NULL') || '] ';

  -- S6A-45: OOS summary (on the fly, flags only). ANALYST refused; QA_OFFICER gets advisory, non-binding output.
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_ai_oos_summary(oos); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_ai_oos_summary(oos); v_t2 := (v_j->>'status') || '/binding=' || (v_j->>'binding');
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-45:' || case when v_t = 'ERR:42501' and v_t2 = 'GENERATED_ON_THE_FLY/binding=false' then 'PASS' else 'FAIL' end || ' [analyst=' || v_t || ',qa=' || v_t2 || '] ';

  -- S6A-46: insights. AUDITOR allowed; ANALYST refused. Counts only, advisory.
  perform set_config('request.jwt.claims', json_build_object('sub', a_aud, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_j := public.wf6_ai_insights(); v_t := v_j->>'status';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_ai_insights(); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-46:' || case when v_t = 'GENERATED_ON_THE_FLY' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [auditor=' || v_t || ',analyst=' || v_t2 || '] ';

  -- S6A-47: structure. Zero direct grants on the 14 tables; 22 new audit/no-delete triggers; no anon execute on new functions or the 0049 w6_forbid_self_approval_* SoD functions; 35 new functions.
  execute 'reset role';
  select count(*) into v_n from information_schema.role_table_grants g where g.table_schema = 'public'
    and g.grantee in ('PUBLIC', 'anon', 'authenticated')
    and g.table_name in ('offline_policy_rules','sync_devices','sync_queue_items','sync_conflicts','sync_audit_events','ai_sources','ai_chunks','ai_sessions','ai_messages','ai_retrieval_citations','ai_feedback_evaluations','ai_model_registry','ai_policy_events','ai_pdf_extractions');
  select count(*) into v_b from pg_trigger t where not t.tgisinternal and t.tgname in ('trg_w6_audit', 'trg_w6_no_delete')
    and t.tgrelid::regclass::text in ('offline_policy_rules','sync_devices','sync_queue_items','sync_conflicts','ai_sources','ai_chunks','ai_sessions','ai_messages','ai_retrieval_citations','ai_feedback_evaluations','ai_model_registry');
  select count(*) into v_a from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname <> 'wf6_ai_output_gate'
      and (p.proname like 'wf6\_off\_%' escape '\' or p.proname like 'wf6\_ai\_%' escape '\' or p.proname like 'w6\_is\_own%' escape '\' or p.proname like 'w6\_ai\_%' escape '\');
  select count(*) into v_s from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and (p.proname like 'wf6\_off\_%' escape '\' or p.proname like 'wf6\_ai\_%' escape '\' or p.proname like 'w6\_ai\_%' escape '\' or p.proname like 'w6\_is\_own%' escape '\' or p.proname like 'w6\_forbid\_self\_approval\_%' escape '\')
      and has_function_privilege('anon', p.oid, 'execute');
  -- 0058 (6B) adds 4 trg_w6_auditor_readonly guards on the M20 write targets. They are counted separately so the 6A baseline of 22 stays exact.
  select count(*) into v_g from pg_trigger t where not t.tgisinternal and t.tgname = 'trg_w6_auditor_readonly';
  -- v_a baseline 36 = 35 at 6A close + wf6_ai_list_models added by 0057 (6B read function). Changed here, documented in DEC-105.
  -- v_a baseline 38 = 36 + wf6_ai_search and wf6_off_list_all_devices added by 0060 (6D-FIX, DEC-109). Changed here, documented in DEC-109.
  v_out := v_out || 'S6A-47:' || case when v_n = 0 and v_b = 22 and v_a = 38 and v_s::integer = 0 and v_g = 4 then 'PASS' else 'FAIL' end
    || ' [direct_grants=' || v_n || ',triggers=' || v_b || ',auditor_guards=' || v_g || ',functions=' || v_a || ',anon_exec=' || v_s || '] ';

  raise exception using errcode = 'P9001', message = 'RESULTS|' || v_out;
end $$;

create or replace function public.run_station6a_m20_m18_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare v_res text; v_line text; v_id text;
begin
  v_res := public.s5b_capture('select public.s6a_m20_m18_case()');
  if v_res not like 'RESULTS|%' then
    return query select 'S6A-31'::text, 'harness error'::text, false, left(v_res, 300);
    return;
  end if;
  for v_line in select unnest(regexp_split_to_array(substring(v_res from 9), ' (?=S6A-[0-9]{2}:)')) loop
    v_id := substring(v_line from '^(S6A-[0-9]{2})');
    return query select v_id, 'Station 6A behaviour test (0053/0054/0055)'::text,
      (v_line like v_id || ':PASS%'), v_line;
  end loop;
end $$;
