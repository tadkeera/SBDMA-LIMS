-- Station 5B DB behaviour tests for migration 0046 (DEC-95).
-- Every write happens inside a rolled-back block (P9001 trick). Nothing persists (DEC-09).
-- Runner: select * from public.run_station5b_db_tests();
-- Helper routines here are named s5b_* and are dropped by tools/run_db_suites.py (harness drop).

create or replace function public.s5b_as_user(p_username text) returns void language plpgsql as $$
declare v_auth uuid;
begin
  execute 'reset role';
  select u.auth_user_id into v_auth from public.users u where u.username = p_username;
  if v_auth is null then raise exception 'NO_FIXTURE_USER %', p_username; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_auth, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function public.s5b_as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Runs the SQL and always rolls back. Returns OK when it ran, or ERR:<sqlstate>:<message>.
create or replace function public.s5b_try(p_user text, p_sql text) returns text language plpgsql as $$
begin
  begin
    perform public.s5b_as_user(p_user);
    execute p_sql;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception
    when sqlstate 'P9001' then return 'OK';
    when others then return 'ERR:' || sqlstate || ':' || sqlerrm;
  end;
end $$;

-- Runs a function that ends by raising P9001 with RESULT:<text>. Returns the text (everything rolls back).
create or replace function public.s5b_capture(p_sql text) returns text language plpgsql as $$
begin
  begin
    execute p_sql;
    return 'NO_RESULT';
  exception
    when sqlstate 'P9001' then return sqlerrm;
    when others then return 'ERR:' || sqlstate || ':' || sqlerrm;
  end;
end $$;

-- Session round trip for one user: record login, end the session, end it again. Ends by raising P9001 with the result.
create or replace function public.s5b_session_case(p_user text) returns void language plpgsql as $$
declare v_sid uuid; v_status text; v_second text := 'NO_ERR'; v_out text; v_ended uuid;
begin
  perform public.s5b_as_user(p_user);
  perform public.wf_record_login_event('s5b session test');
  v_ended := public.wf_end_my_session();
  perform public.s5b_as_postgres();
  select s.status into v_status from public.user_sessions s where s.id = v_ended;
  perform public.s5b_as_user(p_user);
  begin
    perform public.wf_end_my_session();
  exception when others then v_second := sqlstate || ':' || sqlerrm;
  end;
  v_out := 'STATUS=' || coalesce(v_status, 'null') || ';SECOND=' || v_second;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_out;
end $$;

-- Ends every ACTIVE session of demo.qa (rolled back), then calls once more. Ends by raising P9001 with the result.
create or replace function public.s5b_nosession_case(p_user text) returns void language plpgsql as $$
declare v_out text := 'NO_ERR';
begin
  perform public.s5b_as_user(p_user);
  begin
    loop
      perform public.wf_end_my_session();
    end loop;
  exception when sqlstate '22023' then null;  -- no more ACTIVE sessions
  end;
  begin
    perform public.wf_end_my_session();
  exception when others then v_out := sqlstate || ':' || sqlerrm;
  end;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_out;
end $$;

-- Another user's session cannot be ended. Ends by raising P9001 with the result.
create or replace function public.s5b_foreign_session_case() returns void language plpgsql as $$
declare v_other uuid; v_out text;
begin
  -- The admin creates a session (rolled back with the rest); read its id as owner, then the analyst tries to end it.
  perform public.s5b_as_user('demo.admin');
  perform public.wf_record_login_event('s5b foreign session');
  perform public.s5b_as_postgres();
  select s.id into v_other from public.user_sessions s
   join public.users u on u.id = s.user_id where u.username = 'demo.admin' and s.status = 'ACTIVE'
   order by s.started_at desc limit 1;
  perform public.s5b_as_user('demo.analyst');
  begin
    perform public.wf_end_user_session(v_other);
    v_out := 'NO_ERR';
  exception when others then v_out := sqlstate || ':' || sqlerrm;
  end;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_out;
end $$;

-- SUPER_ADMIN upserts a location on an existing site. Ends by raising P9001 with the result.
create or replace function public.s5b_location_case() returns void language plpgsql as $$
declare v_site uuid; v_id uuid; v_id2 uuid; v_out text;
begin
  perform public.s5b_as_postgres();
  select s.id into v_site from public.sites s order by s.code limit 1;
  perform public.s5b_as_user('demo.admin');
  v_id := public.wf_upsert_location(v_site, 'S5B-TEST-LOC', 'STORAGE', 'SIMULATED', 's5b rollback test');
  v_id2 := public.wf_upsert_location(v_site, 'S5B-TEST-LOC', 'STORAGE', 'SIMULATED2', 's5b rollback test');
  v_out := 'UPSERT_SAME_ROW=' || (v_id = v_id2)::text;
  raise exception using errcode = 'P9001', message = 'RESULT:' || v_out;
end $$;

create or replace function public.run_station5b_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare v_res text; v_n integer; v_cap text;
begin
  create temp table if not exists s5b_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s5b_results;
  grant all on s5b_results to authenticated;

  -- Catalog and grants (DEC-67)
  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'wf_end_user_session' and has_function_privilege('authenticated', p.oid, 'EXECUTE')
     and not has_function_privilege('anon', p.oid, 'EXECUTE');
  insert into s5b_results values ('S5B-01', 'DEC-67: wf_end_user_session executable by authenticated, not by anon', v_n = 1, 'matches=' || v_n);

  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'wf_update_department' and p.pronargs = 3;
  insert into s5b_results values ('S5B-02', 'DEC-95 correction: no stray 3-argument wf_update_department overload (0021 owns the 6-argument one)', v_n = 0, 'overloads3=' || v_n);

  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('wf_end_user_session','wf_upsert_location','wf_request_export') and p.prosecdef;
  insert into s5b_results values ('S5B-03', 'DEC-67: new 0046 functions are SECURITY DEFINER', v_n = 3, 'definer=' || v_n);

  select count(*) into v_n from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.grantee in ('anon','authenticated','PUBLIC')
     and g.table_name in ('backup_runs','backup_restore_tests','login_history','user_sessions','monitoring_snapshots',
                          'document_versions','document_reviews','sop_assignments','export_jobs');
  insert into s5b_results values ('S5B-04', 'DEC-67 (unchanged by 0046): zero direct grants on the 9 Wave 5 tables', v_n = 0, 'grants=' || v_n);

  -- Audit CSV export: AUDITOR may request it for PG-RPT-AUDIT only (DEC-35 amendment, DEC-95)
  v_res := public.s5b_try('test.auditor', $q$select public.wf_request_export('CSV_REPORT','PG-RPT-AUDIT',1,'s5b audit export test')$q$);
  insert into s5b_results values ('S5B-05', 'AT-10: AUDITOR may request the audit CSV export (PG-RPT-AUDIT)', v_res = 'OK', v_res);

  v_res := public.s5b_try('test.auditor', $q$select public.wf_request_export('CSV_REPORT','PG-ADM-USERS',1,'s5b other screen test')$q$);
  insert into s5b_results values ('S5B-06', 'AT-10: AUDITOR refused any other export (FORBIDDEN_ROLE)', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);

  v_res := public.s5b_try('demo.analyst', $q$select public.wf_request_export('CSV_REPORT','PG-RPT-AUDIT',1,'s5b analyst test')$q$);
  insert into s5b_results values ('S5B-07', 'AT-10: ANALYST refused the audit export (FORBIDDEN_ROLE)', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);

  v_res := public.s5b_try('demo.qa', $q$select public.wf_request_export('PORTABILITY_EXPORT','PG-RPT-AUDIT',1,'s5b qa test')$q$);
  insert into s5b_results values ('S5B-08', 'QA_OFFICER may still request non-audit exports (0045 behaviour kept)', v_res = 'OK', v_res);

  -- Session end (GAP-W5-SESSION-END)
  v_cap := public.s5b_capture('select public.s5b_session_case(''demo.analyst'')');
  insert into s5b_results values ('S5B-09', 'GAP-W5-SESSION-END: own session ends (ENDED) and a second end is refused (SESSION_NOT_ACTIVE)',
    v_cap like 'RESULT:STATUS=ENDED;SECOND=22023:%SESSION_NOT_ACTIVE%', v_cap);

  v_cap := public.s5b_capture('select public.s5b_foreign_session_case()');
  insert into s5b_results values ('S5B-10', 'GAP-W5-SESSION-END: another user''s session is not found (SESSION_NOT_FOUND)',
    v_cap like 'RESULT:P0002:%SESSION_NOT_FOUND%', v_cap);

  v_res := public.s5b_try('demo.analyst', $q$select public.wf_end_user_session(gen_random_uuid())$q$);
  v_cap := public.s5b_capture('select public.s5b_nosession_case(''demo.qa'')');
  insert into s5b_results values ('S5B-14', 'GAP-W5-SESSION-END: with no ACTIVE session left, wf_end_my_session refuses (SESSION_NOT_ACTIVE)',
    v_cap like 'RESULT:22023:%SESSION_NOT_ACTIVE%', v_cap);
  insert into s5b_results values ('S5B-11', 'GAP-W5-SESSION-END: unknown session id refused (SESSION_NOT_FOUND)', v_res like 'ERR:P0002:%SESSION_NOT_FOUND%', v_res);

  -- Location upsert (PG-ADM-SITES, DEC-95 §2 of 5B plan)
  v_cap := public.s5b_capture('select public.s5b_location_case()');
  insert into s5b_results values ('S5B-12', 'M24: SUPER_ADMIN upserts a location by code (same row on repeat)', v_cap = 'RESULT:UPSERT_SAME_ROW=true', v_cap);

  v_res := public.s5b_try('demo.qa', $q$select public.wf_upsert_location(gen_random_uuid(),'X','T','C','s5b qa refused')$q$);
  insert into s5b_results values ('S5B-13', 'M24: QA_OFFICER refused location writes (FORBIDDEN_ROLE)', v_res like 'ERR:42501:%FORBIDDEN_ROLE%', v_res);

  perform public.s5b_as_postgres();
  return query select r.test_id, r.description, r.passed, r.detail from s5b_results r order by r.test_id;
end $$;
