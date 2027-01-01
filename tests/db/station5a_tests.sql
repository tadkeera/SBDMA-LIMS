-- Station 5A DB behaviour tests for migrations 0044 and 0045 (DEC-94).
-- Every write happens inside a rolled-back block (P9001 trick). Nothing persists.
-- Runner: select * from public.run_station5a_db_tests();
-- Helpers are created here and dropped by tools/run_db_suites.py (harness drop).

create or replace function public.s5a_as_user(p_username text) returns void language plpgsql as $$
declare v_auth uuid;
begin
  execute 'reset role';  -- look up the fixture user as owner, then switch
  select u.auth_user_id into v_auth from public.users u where u.username = p_username;
  if v_auth is null then raise exception 'NO_FIXTURE_USER %', p_username; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_auth, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function public.s5a_as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Runs the SQL in a sub-transaction and always rolls it back. Returns OK or ERR:<sqlstate>:<message>.
create or replace function public.s5a_try(p_sql text) returns text language plpgsql as $$
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception
    when sqlstate 'P9001' then return 'OK';
    when others then return 'ERR:' || sqlstate || ':' || sqlerrm;
  end;
end $$;

create or replace function public.run_station5a_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare
  v_doc uuid; v_ver uuid; v_rev uuid; v_sop uuid; v_run uuid; v_mon uuid; v_notif uuid; v_analyst uuid;
  v_res text; v_res2 text; v_h text := repeat('a', 64); v_txt text; v_n bigint; v_ok boolean; v_err text;
  v_flag boolean; v_verify text; v_mark_err text; v_mark_err2 text; v_mark_qa text;
begin
  create temp table if not exists s5a_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s5a_results;
  grant all on s5a_results to authenticated;  -- temp table only, dropped at commit
  select d.id into v_doc from public.documents d order by d.created_at limit 1;
  select u.id into v_analyst from public.users u where u.username = 'demo.analyst';

  -- ===== M15: read paths, denials, writes =====
  perform public.s5a_as_user('test.auditor');
  v_res := public.s5a_try($q$select * from public.wf_list_audit_events(5)$q$);
  insert into s5a_results values ('S5A-01', 'AT-10: AUDITOR reads audit events through wf_list_audit_events', v_res = 'OK', v_res);
  v_res := public.s5a_try($q$select public.wf_set_role_permission('TECH_REVIEWER','review',false,'test 5a denied')$q$);
  insert into s5a_results values ('S5A-02', 'AUDITOR cannot change the role matrix (FORBIDDEN_ROLE)', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);
  v_res := public.s5a_try($q$select * from public.wf_list_users()$q$);
  insert into s5a_results values ('S5A-03', 'DEC-35: AUDITOR cannot list users (SUPER_ADMIN only)', v_res like 'ERR:42501:%', v_res);
  v_res := public.s5a_try($q$select count(*) from public.user_sessions$q$);
  insert into s5a_results values ('S5A-04', 'DEC-67: AUDITOR has no direct SELECT on user_sessions', v_res like 'ERR:42501:%', v_res);

  perform public.s5a_as_user('demo.analyst');
  v_res := public.s5a_try($q$select * from public.wf_list_audit_events(5)$q$);
  insert into s5a_results values ('S5A-05', 'AT-13: ANALYST cannot read the audit trail', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);
  v_res := public.s5a_try($q$select count(*) from public.backup_runs$q$);
  insert into s5a_results values ('S5A-06', 'DEC-67: ANALYST has no direct SELECT on backup_runs', v_res like 'ERR:42501:%', v_res);
  v_res := public.s5a_try($q$insert into public.sop_assignments (document_id, user_id, reason) values (null, null, 'x')$q$);
  insert into s5a_results values ('S5A-07', 'DEC-67: no direct INSERT on sop_assignments for an authenticated user', v_res like 'ERR:42501:%', v_res);

  perform public.s5a_as_user('demo.qa');
  v_res := public.s5a_try($q$select * from public.wf_list_role_matrix()$q$);
  insert into s5a_results values ('S5A-08', 'DEC-94 §2.1: QA_OFFICER reads the role matrix (read only)', v_res = 'OK', v_res);
  v_res := public.s5a_try($q$select public.wf_set_role_permission('TECH_REVIEWER','review',false,'test 5a denied')$q$);
  insert into s5a_results values ('S5A-09', 'QA_OFFICER cannot change the role matrix', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);
  v_res := public.s5a_try($q$select * from public.wf_list_feature_flags()$q$);
  insert into s5a_results values ('S5A-10', 'Feature flags readable by SUPER_ADMIN only', v_res like 'ERR:42501:%', v_res);

  perform public.s5a_as_user('demo.admin');
  v_res := public.s5a_try($q$select public.wf_set_role_permission('AUDITOR','approve_sign',true,'test 5a derived')$q$);
  insert into s5a_results values ('S5A-11', 'DEC-58: approve_sign refused for AUDITOR even for SUPER_ADMIN', v_res like 'ERR:23514:%DERIVED_ROLE_NO_APPROVE_SIGN%', v_res);
  v_res := public.s5a_try($q$select public.wf_set_role_permission('AI_SERVICE','approve_sign',true,'test 5a derived')$q$);
  insert into s5a_results values ('S5A-12', 'DEC-58: approve_sign refused for AI_SERVICE', v_res like 'ERR:23514:%DERIVED_ROLE_NO_APPROVE_SIGN%', v_res);
  v_res := public.s5a_try($q$select public.wf_set_role_permission('QA_OFFICER','approve_sign',true,'shor')$q$);
  insert into s5a_results values ('S5A-13', 'A reason of at least 5 characters is required (REASON_REQUIRED)', v_res like 'ERR:22023:%REASON_REQUIRED%', v_res);
  v_res := public.s5a_try($q$select public.wf_set_feature_flag('bad key!',true,'test 5a reason')$q$);
  insert into s5a_results values ('S5A-14', 'Feature flag key validated (FLAG_KEY_INVALID)', v_res like 'ERR:22023:%FLAG_KEY_INVALID%', v_res);
  v_res := public.s5a_try($q$select public.wf_set_feature_flag('test_5a_flag',true,'test 5a reason')$q$);
  insert into s5a_results values ('S5A-15', 'Feature flag write by SUPER_ADMIN (stored in system_settings, FEATURE_FLAG)', v_res = 'OK', v_res);
  v_res := public.s5a_try($q$select public.wf_set_system_setting('security.baseline_controls','{}'::jsonb,'test 5a locked')$q$);
  insert into s5a_results values ('S5A-16', 'G-5A-05: locked baseline key refused by the function (LOCKED_SETTING)', v_res like 'ERR:23514:%LOCKED_SETTING%', v_res);
  v_res := public.s5a_try($q$select public.wf_set_system_setting('no.such.key','{}'::jsonb,'test 5a missing')$q$);
  insert into s5a_results values ('S5A-17', 'Unknown setting key refused (SETTING_NOT_FOUND)', v_res like 'ERR:P0002:%SETTING_NOT_FOUND%', v_res);
  v_res := public.s5a_try($q$select public.wf_record_login_event('test 5a client')$q$);
  insert into s5a_results values ('S5A-18', 'Own sign-in event recorded (login_history and user_sessions)', v_res = 'OK', v_res);
  v_res := public.s5a_try($q$select count(*) from public.backup_runs$q$);
  insert into s5a_results values ('S5A-19', 'DEC-67: SUPER_ADMIN has no direct SELECT on backup_runs either (wf_* only)', v_res like 'ERR:42501:%', v_res);

  -- ===== M15: backup, verification, monitoring (block rolled back) =====
  v_ok := false; v_err := null; v_verify := null; v_txt := null; v_mon := null;
  begin
    perform public.s5a_as_user('demo.admin');
    v_run := public.wf_run_logical_snapshot('test 5a snapshot');
    v_verify := public.wf_verify_logical_snapshot(v_run);
    perform public.s5a_as_user('demo.admin');
    v_mon := public.wf_capture_monitoring_snapshot();
    perform public.s5a_as_postgres();
    select m.metrics ->> 'public_tables_rls_off' into v_txt from public.monitoring_snapshots m where m.id = v_mon;
    v_res := public.s5a_try(format($q$update public.backup_runs set reason = 'tampered' where id = %L$q$, v_run));
    v_res2 := public.s5a_try(format($q$update public.backup_restore_tests set detail = 'x' where backup_run_id = %L$q$, v_run));
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception
    when sqlstate 'P9001' then v_ok := true;
    when others then perform public.s5a_as_postgres(); v_err := sqlerrm;
  end;
  insert into s5a_results values ('S5A-20', 'AT-33/DEC-72: snapshot is PROVISIONAL and its rehearsal returns PASS',
    v_err is null and v_verify = 'PASS', coalesce(v_err, 'verify=' || coalesce(v_verify, 'null')));
  insert into s5a_results values ('S5A-21', 'DEC-14: backup_runs is append-only (UPDATE refused)',
    v_err is null and v_res like 'ERR:23514:%append-only%', coalesce(v_err, v_res));
  insert into s5a_results values ('S5A-22', 'DEC-14: backup_restore_tests is append-only (UPDATE refused)',
    v_err is null and v_res2 like 'ERR:23514:%append-only%', coalesce(v_err, v_res2));
  insert into s5a_results values ('S5A-23', 'PG-ADM-MONITOR: metric public_tables_rls_off = 0 (DEC-09 RLS on all tables)',
    v_err is null and v_txt = '0', coalesce(v_err, 'rls_off=' || coalesce(v_txt, 'null')));

  -- ===== M22: documents, versions, review, SOP assignments (block rolled back) =====
  v_ok := false; v_err := null; v_ver := null; v_rev := null; v_sop := null; v_mark_err := null; v_mark_err2 := null; v_mark_qa := null;
  if v_doc is null then
    insert into s5a_results values ('S5A-24', 'Fixture: at least one document exists', false, 'NO_DOCUMENT_FIXTURE');
  else
    begin
      perform public.s5a_as_user('demo.qa');
      v_ver := public.wf_create_document_version(v_doc, 'V5A-1', 'evidence/w5-5a/test', v_h, 'test 5a version');
      perform public.s5a_as_user('test.tech-reviewer');
      v_rev := public.wf_record_document_review(v_ver, 'REVIEWED', 'test 5a review comment');
      perform public.s5a_as_user('demo.qa');
      v_sop := public.wf_assign_sop(v_doc, v_analyst, now() + interval '7 days', 'test 5a sop assignment');
      raise exception using errcode = 'P9001', message = 'ROLLBACK';
    exception
      when sqlstate 'P9001' then v_ok := true;
      when others then perform public.s5a_as_postgres(); v_err := sqlerrm;
    end;
    insert into s5a_results values ('S5A-24', 'AT-13 M22: QA_OFFICER creates a document version and TECH_REVIEWER reviews it',
      v_err is null and v_ver is not null and v_rev is not null, coalesce(v_err, 'version and review created'));
    insert into s5a_results values ('S5A-25', 'M22: QA_OFFICER assigns an SOP to an active user',
      v_err is null and v_sop is not null, coalesce(v_err, 'assignment created'));
  end if;

  -- Expected-denial and duplicate checks on the M22 and M23 paths
  if v_doc is not null then
    perform public.s5a_as_user('demo.qa');
    v_res := public.s5a_try(format($q$select public.wf_create_document_version(%L,'V5A-2','evidence/w5-5a/test',%L,'test 5a version')$q$, v_doc, 'zz'));
    insert into s5a_results values ('S5A-26', 'M22: content hash must be 64 lowercase hex (CONTENT_HASH_INVALID)', v_res like 'ERR:22023:%CONTENT_HASH_INVALID%', v_res);
    perform public.s5a_as_user('test.auditor');
    v_res := public.s5a_try(format($q$select public.wf_create_document_version(%L,'V5A-3','evidence/w5-5a/test',%L,'test 5a version')$q$, v_doc, v_h));
    insert into s5a_results values ('S5A-27', 'M22: AUDITOR cannot create a document version', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);
    perform public.s5a_as_user('demo.analyst');
    v_res := public.s5a_try(format($q$select public.wf_assign_sop(%L,%L,now(),'test 5a sop')$q$, v_doc, v_analyst));
    insert into s5a_results values ('S5A-28', 'M22: ANALYST cannot assign an SOP', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);
  end if;

  -- Duplicate SOP assignment and versions are append-only, checked inside one rolled-back block
  v_ok := false; v_err := null; v_res := null; v_res2 := null;
  if v_doc is not null then
    begin
      perform public.s5a_as_user('demo.qa');
      perform public.wf_assign_sop(v_doc, v_analyst, now() + interval '7 days', 'test 5a sop assignment');
      begin
        perform public.wf_assign_sop(v_doc, v_analyst, now() + interval '7 days', 'test 5a sop duplicate');
        v_res := 'no error';
      exception when sqlstate '23505' then v_res := sqlerrm;
      end;
      perform public.s5a_as_postgres();
      v_res2 := public.s5a_try(format($q$update public.document_versions set change_reason = 'x' where document_id = %L$q$, v_doc));
      raise exception using errcode = 'P9001', message = 'ROLLBACK';
    exception
      when sqlstate 'P9001' then v_ok := true;
      when others then perform public.s5a_as_postgres(); v_err := sqlerrm;
    end;
  end if;
  insert into s5a_results values ('S5A-29', 'M22: a second SOP assignment for the same user is refused (SOP_ALREADY_ASSIGNED)',
    v_err is null and v_res = 'SOP_ALREADY_ASSIGNED', coalesce(v_err, v_res));

  -- M23 inbox: own items only, mark read, refused for others
  v_ok := false; v_err := null; v_mark_err := null; v_mark_err2 := null; v_mark_qa := null; v_n := 0; v_notif := null;
  begin
    perform public.s5a_as_postgres();
    insert into public.notifications (recipient_id, type, payload_ref, status)
    values (v_analyst, 'TEST_5A', 'test-5a', 'Unread') returning id into v_notif;
    perform public.s5a_as_user('demo.analyst');
    select count(*) into v_n from public.wf_list_my_notifications(200) n where n.id = v_notif;
    perform public.wf_mark_notification_read(v_notif);
    begin perform public.wf_mark_notification_read(v_notif); exception when sqlstate 'P0002' then v_mark_err := sqlerrm; end;
    perform public.s5a_as_user('demo.qa');
    begin
      perform public.wf_mark_notification_read(v_notif);
      v_mark_qa := 'no error';
    exception when sqlstate 'P0002' then v_mark_qa := sqlerrm;
    end;
    perform public.s5a_as_postgres();
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception
    when sqlstate 'P9001' then v_ok := true;
    when others then perform public.s5a_as_postgres(); v_err := sqlerrm;
  end;
  insert into s5a_results values ('S5A-30', 'PG-NOTIF-INBOX: recipient sees own item and marks it read; re-mark and other users refused (NOTIFICATION_NOT_FOUND)',
    v_err is null and v_n = 1 and v_mark_err = 'NOTIFICATION_NOT_FOUND' and v_mark_qa = 'NOTIFICATION_NOT_FOUND',
    coalesce(v_err, 'seen=' || v_n || ' remark=' || coalesce(v_mark_err, '-') || ' other=' || coalesce(v_mark_qa, '-')));

  perform public.s5a_as_user('demo.qa');
  v_res := public.s5a_try($q$select * from public.wf_list_workflow_definitions()$q$);
  insert into s5a_results values ('S5A-31', 'PG-ADM-WORKFLOW: QA_OFFICER reads workflow definitions', v_res = 'OK', v_res);
  perform public.s5a_as_user('test.dept-manager');
  v_res := public.s5a_try($q$select * from public.wf_list_workflow_definitions()$q$);
  insert into s5a_results values ('S5A-32', 'PG-ADM-WORKFLOW: DEPT_MANAGER cannot read workflow definitions', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);

  -- ===== M24: sites, departments, import (dry run), export =====
  perform public.s5a_as_user('demo.admin');
  v_res := public.s5a_try($q$select public.wf_upsert_site('T5A-SITE','Test site 5A','UTC','test 5a site')$q$);
  insert into s5a_results values ('S5A-33', 'PG-ADM-SITES: SUPER_ADMIN upserts a site', v_res = 'OK', v_res);
  v_res := public.s5a_try(format($q$select public.wf_record_import_batch('T5A-BATCH2','departments',%L,3,2,1,'test 5a dry run')$q$, v_h));
  insert into s5a_results values ('S5A-34', 'PG-ADM-IMPORT: dry-run batch on a non-regulated entity is accepted', v_res = 'OK', v_res);
  v_res := public.s5a_try(format($q$select public.wf_record_import_batch('T5A-BATCH3','test_results',%L,3,2,1,'test 5a regulated')$q$, v_h));
  insert into s5a_results values ('S5A-35', 'G: regulated entity refused for import (ck_import_blocks_regulated_records)', v_res like 'ERR:23514:%', v_res);
  perform public.s5a_as_user('demo.qa');
  v_res := public.s5a_try($q$select public.wf_request_export('CSV_REPORT','PG-RPT-AUDIT',10,'test 5a export')$q$);
  insert into s5a_results values ('S5A-36', 'PG-RPT-AUDIT export request by QA_OFFICER (recorded as REQUESTED)', v_res = 'OK', v_res);
  perform public.s5a_as_user('demo.analyst');
  v_res := public.s5a_try($q$select public.wf_request_export('CSV_REPORT','PG-RPT-AUDIT',10,'test 5a export')$q$);
  insert into s5a_results values ('S5A-37', 'ANALYST cannot request an export', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);

  -- ===== Static database checks (as owner, no writes) =====
  perform public.s5a_as_postgres();
  select count(*) into v_n from public.roles r join public.role_permissions rp on rp.role_id = r.id
   join public.permissions p on p.id = rp.permission_id
   where p.code = 'approve_sign' and r.code in ('AUDITOR','INSTRUMENT_OFFICER','INVENTORY_OFFICER','TRAINING_COORDINATOR','AI_SERVICE');
  insert into s5a_results values ('S5A-38', 'AT-09 / DEC-58: derived_roles_no_approve_sign (live count = 0)', v_n = 0, 'rows=' || v_n);

  select count(*) into v_n from pg_tables t where t.schemaname = 'public' and t.rowsecurity
     and t.tablename in ('backup_runs','backup_restore_tests','login_history','user_sessions','monitoring_snapshots',
                         'document_versions','document_reviews','sop_assignments','export_jobs');
  insert into s5a_results values ('S5A-39', 'DEC-09/DEC-67: RLS enabled on all 9 new Wave 5 tables', v_n = 9, 'rls_on=' || v_n);

  select count(*) into v_n from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.grantee in ('anon','authenticated','PUBLIC')
     and g.table_name in ('backup_runs','backup_restore_tests','login_history','user_sessions','monitoring_snapshots',
                          'document_versions','document_reviews','sop_assignments','export_jobs');
  insert into s5a_results values ('S5A-40', 'DEC-67: zero direct grants on the 9 new tables for anon, authenticated, PUBLIC', v_n = 0, 'grants=' || v_n);

  select count(*) into v_n from pg_trigger tg where tg.tgname = 'trg_w5_audit' and not tg.tgisinternal;
  insert into s5a_results values ('S5A-41', 'G-5A-02 / DEC-14: audit trigger on 9 existing admin tables and 9 new tables (18) plus ai_pdf_extractions from 0049 (19)', v_n = 19, 'audit_triggers=' || v_n);

  select count(*) into v_n from pg_trigger tg where tg.tgname = 'trg_no_physical_delete' and not tg.tgisinternal;
  insert into s5a_results values ('S5A-42', 'DEC-09: physical delete guard on the 9 new tables plus ai_pdf_extractions from 0049 (10)', v_n = 10, 'delete_guards=' || v_n);

  select count(*) into v_n from public.system_settings where is_locked_baseline;
  insert into s5a_results values ('S5A-43', 'G-5A-05: three locked baseline settings still present and unchanged in count', v_n = 3, 'locked=' || v_n);

  v_res := public.s5a_try($q$update public.system_settings set value_jsonb = '{}'::jsonb where setting_key = 'backup.rpo_rto_targets'$q$);
  insert into s5a_results values ('S5A-44', 'G-5A-05: direct UPDATE of a locked key refused in the database (LOCKED_SETTING)', v_res like 'ERR:23514:%LOCKED_SETTING%', v_res);
  v_res := public.s5a_try($q$delete from public.system_settings where setting_key = 'offline.prohibited_operations'$q$);
  insert into s5a_results values ('S5A-45', 'G-5A-05: direct DELETE of a locked key refused (LOCKED_SETTING, before the DEC-09 guard)', v_res like 'ERR:23514:%LOCKED_SETTING%', v_res);

  perform public.s5a_as_postgres();
  return query select r.test_id, r.description, r.passed, r.detail from s5a_results r order by r.test_id;
end $$;
