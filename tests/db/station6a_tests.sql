-- Station 6A DB behaviour tests for migrations 0048 and 0049 (DEC-101).
-- Every write happens inside a rolled-back block (P9001 trick). Nothing persists (DEC-09).
-- Runner: select * from public.run_station6a_db_tests();
-- Helper routines here are named s6a_* and are dropped by tools/run_db_suites.py (harness drop).
-- Fixture helpers s5b_as_user, s5b_as_postgres, s5b_try and s5b_capture come from station5b_tests.sql.
-- Not covered in this file: M17, M19, M21 read/write functions and M20 sync storage (still open in 6A).

-- Case: M18 output gate as a real user. Returns the gate result and the number of new ai_policy_events rows.
create or replace function public.s6a_ai_case(p_action text) returns void language plpgsql as $$
declare v_before integer; v_after integer; v_res text;
begin
  select count(*) into v_before from public.ai_policy_events;
  perform public.s5b_as_user('demo.qa');
  v_res := public.wf6_ai_output_gate(p_action);
  perform public.s5b_as_postgres();
  select count(*) into v_after from public.ai_policy_events;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_res || '|DELTA:' || (v_after - v_before);
end $$;

-- Case: M20 offline gate for one operation while offline. Returns the result and the number of new sync_audit_events rows.
create or replace function public.s6a_offline_case(p_op text, p_offline boolean) returns void language plpgsql as $$
declare v_before integer; v_after integer; v_res text;
begin
  select count(*) into v_before from public.sync_audit_events;
  v_res := public.wf6_offline_operation_gate(p_op, p_offline);
  select count(*) into v_after from public.sync_audit_events;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_res || '|DELTA:' || (v_after - v_before);
end $$;

-- Case: M21 SoD on change_controls. Returns the outcome of self-approval and of approval by another person.
create or replace function public.s6a_sod_change_case() returns void language plpgsql as $$
declare v_id uuid; v_self text := 'NO_ERR'; v_other text := 'NO_ERR';
begin
  insert into public.change_controls (title, reason, requested_by) values ('S6A-PROBE', 'S6A probe reason', 'S6A_REQUESTER') returning id into v_id;
  begin
    update public.change_controls set approved_by = 'S6A_REQUESTER', status = 'Approved' where id = v_id;
    v_self := 'NOT_REFUSED';
  exception when sqlstate '42501' then v_self := 'REFUSED:' || sqlerrm;
  end;
  begin
    update public.change_controls set approved_by = 'S6A_OTHER_APPROVER', status = 'Approved' where id = v_id;
    v_other := 'OK';
  exception when others then v_other := 'ERR:' || sqlstate || ':' || sqlerrm;
  end;
  raise exception using errcode = 'P9001', message = 'SELF=' || v_self || '|OTHER=' || v_other;
end $$;

-- Case: M21 SoD on validation_tests (IQ/OQ/PQ executor cannot approve own execution).
create or replace function public.s6a_sod_test_case() returns void language plpgsql as $$
declare v_id uuid; v_self text := 'NO_ERR'; v_other text := 'NO_ERR';
begin
  insert into public.validation_tests (protocol_id, test_case_id, expected_result, executed_by) values ('S6A-PROTO', 'S6A-TC-1', 'expected', 'S6A_EXECUTOR') returning id into v_id;
  begin
    update public.validation_tests set approved_by = 'S6A_EXECUTOR', status = 'Approved' where id = v_id;
    v_self := 'NOT_REFUSED';
  exception when sqlstate '42501' then v_self := 'REFUSED:' || sqlerrm;
  end;
  begin
    update public.validation_tests set approved_by = 'S6A_QA_OFFICER', status = 'Approved' where id = v_id;
    v_other := 'OK';
  exception when others then v_other := 'ERR:' || sqlstate || ':' || sqlerrm;
  end;
  raise exception using errcode = 'P9001', message = 'SELF=' || v_self || '|OTHER=' || v_other;
end $$;


-- Case: sync_devices visibility by role (0050). A device owned by test.reception is seen by its owner,
-- QA_OFFICER, AUDITOR and SUPER_ADMIN, and not by an unrelated user.
create or replace function public.s6a_device_case() returns void language plpgsql as $$
declare v_uid uuid; v_qa integer; v_aud integer; v_adm integer; v_own integer; v_other integer;
begin
  select u.id into v_uid from public.users u where u.username = 'test.reception';
  insert into public.sync_devices (user_id, device_fingerprint, status, registered_at, last_seen_at)
  values (v_uid, 'S6A-FP-0001', 'Active', now(), now());
  perform public.s5b_as_user('demo.qa');
  select count(*) into v_qa from public.wf_list_sync_devices(500) x where x.device_fingerprint = 'S6A-FP-0001';
  perform public.s5b_as_user('test.auditor');
  select count(*) into v_aud from public.wf_list_sync_devices(500) x where x.device_fingerprint = 'S6A-FP-0001';
  perform public.s5b_as_user('demo.admin');
  select count(*) into v_adm from public.wf_list_sync_devices(500) x where x.device_fingerprint = 'S6A-FP-0001';
  perform public.s5b_as_user('test.reception');
  select count(*) into v_own from public.wf_list_sync_devices(500) x where x.device_fingerprint = 'S6A-FP-0001';
  perform public.s5b_as_user('test.tech-reviewer');
  select count(*) into v_other from public.wf_list_sync_devices(500) x where x.device_fingerprint = 'S6A-FP-0001';
  perform public.s5b_as_postgres();
  raise exception using errcode = 'P9001', message = 'QA=' || v_qa || '|AUD=' || v_aud || '|ADM=' || v_adm || '|OWN=' || v_own || '|OTHER=' || v_other;
end $$;


-- Case: M17 write path as QA_OFFICER (0051). Creates source, edition, reference and review, then rolls back.
create or replace function public.s6a_m17_case() returns void language plpgsql as $$
declare v_src uuid; v_ed uuid; v_ref uuid; v_rev uuid; v_bad text := 'NO_ERR'; v_dec text := 'NO_ERR';
begin
  perform public.s5b_as_user('demo.qa');
  v_src := public.wf6_create_regulatory_source('S6A-SRC', 'S6A source', 'S6A publisher', 'MONOGRAPH', 'INTERNAL');
  v_ed := public.wf6_create_regulatory_edition(v_src, 'S6A-2026', date '2026-01-01', date '2026-01-01', null, 'LICENSED', 'S6A-LIC');
  v_ref := public.wf6_record_regulatory_reference(v_ed, 'S6A-DOC', 'M-1', 'S-1', 'P-1', 'sim://s6a', repeat('a', 64), 'INTERNAL');
  v_rev := public.wf6_record_regulatory_review(v_ed, 'S6A change', 'S6A impact', 'ACCEPTED');
  begin
    perform public.wf6_record_regulatory_reference(v_ed, 'S6A-DOC2', null, null, null, null, 'NOT-A-HASH', 'INTERNAL');
    v_bad := 'NOT_REFUSED';
  exception when sqlstate '22023' then v_bad := 'REFUSED:' || sqlerrm;
  end;
  begin
    perform public.wf6_record_regulatory_review(v_ed, 'S6A change', 'S6A impact', 'MAYBE');
    v_dec := 'NOT_REFUSED';
  exception when sqlstate '22023' then v_dec := 'REFUSED:' || sqlerrm;
  end;
  perform public.s5b_as_postgres();
  raise exception using errcode = 'P9001', message = 'SRC=' || (v_src is not null) || '|ED=' || (v_ed is not null) || '|REF=' || (v_ref is not null) || '|REV=' || (v_rev is not null) || '|BAD=' || v_bad || '|DEC=' || v_dec;
end $$;

-- Case: M19 acknowledge once as INSTRUMENT_OFFICER (0051). An alert is inserted as postgres, then rolled back.
create or replace function public.s6a_m19_case() returns void language plpgsql as $$
declare v_id uuid; v_first text := 'NO_ERR'; v_second text := 'NO_ERR'; v_status text; v_by text;
begin
  insert into public.resource_alerts (resource_type, resource_id, alert_type, severity, generated_at, status)
  values ('INSTRUMENT', 'S6A-RES-1', 'UTILIZATION', 'HIGH', now(), 'Open') returning id into v_id;
  perform public.s5b_as_user('test.instrument-officer');
  begin
    perform public.wf6_acknowledge_resource_alert(v_id);
    v_first := 'OK';
  exception when others then v_first := 'ERR:' || sqlstate;
  end;
  begin
    perform public.wf6_acknowledge_resource_alert(v_id);
    v_second := 'NOT_REFUSED';
  exception when sqlstate '22023' then v_second := 'REFUSED:' || sqlerrm;
  end;
  perform public.s5b_as_postgres();
  select a.status, a.acknowledged_by into v_status, v_by from public.resource_alerts a where a.id = v_id;
  raise exception using errcode = 'P9001', message = 'FIRST=' || v_first || '|SECOND=' || v_second || '|STATUS=' || v_status || '|BY=' || coalesce(v_by, 'NULL');
end $$;

create or replace function public.run_station6a_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare v_res text; v_n integer; v_fn text; v_ops text[] := array['ESIGN','APPROVE_RESULT','ISSUE_COA','CLOSE_OOS','RBAC_CHANGE','AUDIT_EXPORT']; v_i integer;
begin
  create temp table if not exists s6a_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s6a_results;
  grant all on s6a_results to authenticated;

  -- 0048: samples fix and DEC-67 repoint
  insert into s6a_results values ('S6A-01', 'GAP-5C3-IMPORT-SAMPLES-DB: samples is blocked by ck_import_blocks_regulated_records (0048)',
    (select pg_get_constraintdef(oid) like '%''samples''%' from pg_constraint where conname = 'ck_import_blocks_regulated_records'), 'checked');
  select count(*) into v_n from information_schema.role_table_grants where table_schema = 'public'
    and table_name in ('resource_status_snapshots', 'sync_devices') and grantee in ('PUBLIC', 'anon', 'authenticated');
  insert into s6a_results values ('S6A-02', 'DEC-67: no direct grants on resource_status_snapshots or sync_devices (0048)', v_n = 0, 'count=' || v_n);
  insert into s6a_results values ('S6A-03', 'DEC-67: repoint read functions exist and are EXECUTE for authenticated only (0048)',
    has_function_privilege('authenticated', 'public.wf_list_sync_devices(integer)', 'execute')
    and has_function_privilege('authenticated', 'public.wf_list_resource_status_snapshots(integer)', 'execute')
    and not has_function_privilege('anon', 'public.wf_list_sync_devices(integer)', 'execute')
    and not has_function_privilege('anon', 'public.wf_list_resource_status_snapshots(integer)', 'execute'), 'checked');

  -- 0049 / DEC-67: ai_pdf_extractions has zero direct grants and RLS on
  select count(*) into v_n from information_schema.role_table_grants where table_schema = 'public'
    and table_name = 'ai_pdf_extractions' and grantee in ('PUBLIC', 'anon', 'authenticated');
  insert into s6a_results values ('S6A-04', 'DEC-67: ai_pdf_extractions has zero direct grants and RLS on (0049)',
    v_n = 0 and (select relrowsecurity from pg_class where oid = 'public.ai_pdf_extractions'::regclass), 'count=' || v_n);
  v_res := public.s5b_try('demo.qa', 'insert into public.ai_pdf_extractions (document_ref, extraction_payload, reason) values (''S6A'', ''{}''::jsonb, ''S6A probe'')');
  insert into s6a_results values ('S6A-05', 'DEC-67: authenticated cannot write ai_pdf_extractions directly (42501)', v_res like 'ERR:42501:%', v_res);

  select count(*) into v_n from pg_trigger tg where tg.tgrelid = 'public.ai_pdf_extractions'::regclass and not tg.tgisinternal
    and tg.tgname in ('trg_w5_audit', 'trg_no_physical_delete', 'trg_row_meta');
  insert into s6a_results values ('S6A-04b', 'DEC-14 / DEC-09: ai_pdf_extractions has audit, no-delete and row-meta triggers (0049)', v_n = 3, 'count=' || v_n);

  -- 0049 / DEC-58: AI output gate
  v_res := public.s5b_capture('select public.s6a_ai_case(''APPROVE'')');
  insert into s6a_results values ('S6A-06', 'DEC-58: AI APPROVE is refused and logged to ai_policy_events (atomic)',
    v_res = 'RESULT:BLOCKED:AI_OUTPUT_NOT_BINDING|DELTA:1', v_res);
  v_res := public.s5b_capture('select public.s6a_ai_case(''SEARCH'')');
  insert into s6a_results values ('S6A-07', 'DEC-58: advisory AI SEARCH is allowed and not logged as blocked',
    v_res = 'RESULT:ALLOWED|DELTA:0', v_res);
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.proname ~ '(approve|sign|coa|close_oos|issue)') and p.prosrc ~* 'ai_(policy_events|pdf_extractions|sessions|messages|chunks|sources|model_registry|feedback_evaluations|retrieval_citations)';
  insert into s6a_results values ('S6A-08', 'DEC-58: no approve/sign/CoA/OOS-close function reads or writes ai_* tables', v_n = 0, 'matches=' || v_n);

  -- 0049 / M20: each of the six locked operations refused while offline, logged to sync_audit_events (one test each)
  for v_i in 1..array_length(v_ops, 1) loop
    v_res := public.s5b_capture(format('select public.s6a_offline_case(%L, true)', v_ops[v_i]));
    insert into s6a_results values ('S6A-' || lpad((8 + v_i)::text, 2, '0') || '-' || v_ops[v_i],
      'M20 offline: ' || v_ops[v_i] || ' refused with OFFLINE_OPERATION_PROHIBITED and logged',
      v_res = 'RESULT:OFFLINE_OPERATION_PROHIBITED|DELTA:1', v_res);
  end loop;
  v_res := public.s5b_capture('select public.s6a_offline_case(''ESIGN'', false)');
  insert into s6a_results values ('S6A-15', 'M20 online: ESIGN is allowed and not logged', v_res = 'RESULT:ALLOWED|DELTA:0', v_res);

  -- 0049 / M21 SoD: SELF_APPROVAL_FORBIDDEN on change_controls and validation_tests
  v_res := public.s5b_capture('select public.s6a_sod_change_case()');
  insert into s6a_results values ('S6A-16', 'M21 SoD: change_controls self-approval refused (SELF_APPROVAL_FORBIDDEN); other approver allowed',
    v_res = 'SELF=REFUSED:SELF_APPROVAL_FORBIDDEN: requester cannot approve own change control|OTHER=OK', v_res);
  v_res := public.s5b_capture('select public.s6a_sod_test_case()');
  insert into s6a_results values ('S6A-17', 'M21 SoD: validation_tests self-approval refused (SELF_APPROVAL_FORBIDDEN); QA approver allowed',
    v_res = 'SELF=REFUSED:SELF_APPROVAL_FORBIDDEN: executor cannot approve own IQ/OQ/PQ execution|OTHER=OK', v_res);

  -- 0050: sync_devices visibility by role (owner, QA_OFFICER, AUDITOR, SUPER_ADMIN; not others)
  v_res := public.s5b_capture('select public.s6a_device_case()');
  insert into s6a_results values ('S6A-18', 'M20/PG-OFF-STATUS: sync device visible to owner, QA_OFFICER, AUDITOR, SUPER_ADMIN; not to unrelated user (0050)',
    v_res = 'QA=1|AUD=1|ADM=1|OWN=1|OTHER=0', v_res);

  -- 0048: resource read allowed for every PG-RES-USAGE role that may view; refused for ANALYST and AI_SERVICE
  v_res := concat_ws(',',
    public.s5b_try('test.instrument-officer', 'select * from public.wf_list_resource_status_snapshots(1)'),
    public.s5b_try('test.dept-manager', 'select * from public.wf_list_resource_status_snapshots(1)'),
    public.s5b_try('test.lab-director', 'select * from public.wf_list_resource_status_snapshots(1)'),
    public.s5b_try('demo.qa', 'select * from public.wf_list_resource_status_snapshots(1)'),
    public.s5b_try('test.auditor', 'select * from public.wf_list_resource_status_snapshots(1)'));
  insert into s6a_results values ('S6A-19', 'PG-RES-USAGE: INSTRUMENT_OFFICER, DEPT_MANAGER, LAB_DIRECTOR, QA_OFFICER, AUDITOR can read (dash/exec, dash/workload)',
    v_res = 'OK,OK,OK,OK,OK', v_res);
  v_res := concat_ws(',',
    left(public.s5b_try('demo.analyst', 'select * from public.wf_list_resource_status_snapshots(1)'), 10),
    left(public.s5b_try('test.ai-service', 'select * from public.wf_list_resource_status_snapshots(1)'), 10));
  insert into s6a_results values ('S6A-20', 'PG-RES-USAGE: ANALYST and AI_SERVICE refused (42501)', v_res = 'ERR:42501:,ERR:42501:', v_res);

  -- 0051 / M17: write path for QA_OFFICER; validation refused; analyst denied
  v_res := public.s5b_capture('select public.s6a_m17_case()');
  insert into s6a_results values ('S6A-21', 'M17: QA_OFFICER creates source, edition, reference and review; bad checksum and bad decision refused (0051)',
    v_res = 'SRC=true|ED=true|REF=true|REV=true|BAD=REFUSED:INVALID_CHECKSUM_SHA256|DEC=REFUSED:INVALID_REVIEW_DECISION', v_res);
  v_res := public.s5b_try('demo.analyst', 'select public.wf6_create_regulatory_source(''S6A-X'', ''X'', null, null, null)');
  insert into s6a_results values ('S6A-22', 'M17: ANALYST cannot create a regulatory source (42501)', v_res like 'ERR:42501:%', v_res);
  v_res := public.s5b_try('test.reception', 'select * from public.wf6_list_regulatory_sources()');
  insert into s6a_results values ('S6A-23', 'M17: RECEPTION_OFFICER cannot read regulatory sources (42501)', v_res like 'ERR:42501:%', v_res);
  v_res := concat_ws(',', public.s5b_try('test.auditor', 'select * from public.wf6_list_regulatory_sources()'), public.s5b_try('test.lab-director', 'select * from public.wf6_list_regulatory_sources()'));
  insert into s6a_results values ('S6A-24', 'M17: AUDITOR and LAB_DIRECTOR can read regulatory sources', v_res = 'OK,OK', v_res);

  -- 0051 / M19: alerts readable by the PG-RES-USAGE roles; acknowledged once by an authorised role
  v_res := public.s5b_capture('select public.s6a_m19_case()');
  insert into s6a_results values ('S6A-25', 'M19: alert acknowledged once (Open to Acknowledged, actor recorded); second attempt refused (22023)',
    v_res = 'FIRST=OK|SECOND=REFUSED:ALERT_NOT_OPEN|STATUS=Acknowledged|BY=test.instrument-officer', v_res);
  v_res := concat_ws(',', public.s5b_try('test.auditor', 'select * from public.wf6_list_resource_alerts(1)'), public.s5b_try('test.instrument-officer', 'select * from public.wf6_list_resource_alerts(1)'));
  insert into s6a_results values ('S6A-26', 'M19: AUDITOR and INSTRUMENT_OFFICER can list resource alerts', v_res = 'OK,OK', v_res);
  v_res := public.s5b_try('test.auditor', 'select public.wf6_acknowledge_resource_alert(gen_random_uuid())');
  insert into s6a_results values ('S6A-27', 'M19: AUDITOR cannot acknowledge an alert (42501)', left(v_res, 10) = 'ERR:42501:', v_res);

  -- 0051: audit and no-delete triggers on the five written tables; zero direct grants; EXECUTE only for authenticated
  select count(*) into v_n from pg_trigger t join pg_class c on c.oid = t.tgrelid
   where t.tgname in ('trg_w6_audit', 'trg_w6_no_delete') and c.relname in ('regulatory_sources', 'regulatory_editions', 'regulatory_references', 'regulatory_change_reviews', 'resource_alerts');
  insert into s6a_results values ('S6A-28', 'DEC-14 / DEC-09: audit and no-delete triggers on the five M17/M19 tables (10 expected)', v_n = 10, 'count=' || v_n);
  select count(*) into v_n from information_schema.role_table_grants where table_schema = 'public'
   and table_name in ('regulatory_sources', 'regulatory_editions', 'regulatory_references', 'regulatory_change_reviews', 'resource_alerts') and grantee in ('PUBLIC', 'anon', 'authenticated');
  insert into s6a_results values ('S6A-29', 'DEC-67: zero direct grants on the five M17/M19 tables', v_n = 0, 'count=' || v_n);
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'wf6_%'
   and has_function_privilege('anon', p.oid, 'execute');
  insert into s6a_results values ('S6A-30', 'DEC-67: no wf6_* function is executable by anon', v_n = 0, 'count=' || v_n);

  return query select r.test_id, r.description, r.passed, r.detail from s6a_results r order by r.test_id;
end $$;
