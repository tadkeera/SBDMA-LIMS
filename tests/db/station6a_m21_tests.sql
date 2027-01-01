-- Station 6A behaviour tests for migration 0056 (M21 validation, PG-VAL-* screens). DEC-104.
-- Harness: s6a_m21_case() does every fixture write and every test call, then raises P9001 with the results,
-- so all writes roll back (same pattern as station6a_m20_m18). run_station6a_m21_db_tests() parses the results.
-- Installed and run by tools/run_db_suites.py; the harness routines are dropped in the runner's finally block.

create or replace function public.s6a_m21_case() returns void language plpgsql as $$
declare
  v_out text := '';
  v_t text; v_t2 text; v_n integer; v_b integer; v_a integer; v_s text; v_id uuid; v_id2 uuid; v_id3 uuid;
  u_an uuid; a_an uuid; u_qa uuid; a_qa uuid; a_aud uuid; v_proj uuid; v_doc uuid; v_req uuid; v_test uuid; v_risk uuid;
begin
  select id, auth_user_id into u_an, a_an from public.users where username = 'demo.analyst';
  select id, auth_user_id into u_qa, a_qa from public.users where username = 'demo.qa';
  select auth_user_id into a_aud from public.users where username = 'test.auditor';

  -- S6A-48: role gating. ANALYST cannot create a validation project; QA_OFFICER can.
  perform set_config('request.jwt.claims', json_build_object('sub', a_an, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_val_project_save(null, 'S6A-SYS', 'scope', 'env', null, 'Planned'); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_qa, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin v_proj := public.wf6_val_project_save(null, 'S6A-SYS', 'scope', 'env', null, 'Planned'); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-48:' || case when v_t = 'ERR:42501' and v_t2 = 'OK' then 'PASS' else 'FAIL' end || ' [analyst=' || v_t || ',qa=' || v_t2 || '] ';

  -- S6A-49: SELF_APPROVAL_FORBIDDEN on a document. demo.qa creates a URS and tries to approve it (same user).
  begin v_doc := public.wf6_val_document_save(null, v_proj, 'URS', 'S6A-v1', 'Draft', null); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin perform public.wf6_val_document_approve(v_doc); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-49:' || case when v_t = 'OK' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [create=' || v_t || ',self_approve=' || v_t2 || '] ';

  -- S6A-50: 0049 SoD trigger on validation_tests. demo.qa records an executed test and tries to approve it.
  begin v_test := public.wf6_val_test_save(null, 'IQ', 'S6A-IQ-1', 'TC-S6A-1', 'exp', 'act', 'Pass'); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin perform public.wf6_val_test_approve(v_test); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-50:' || case when v_t = 'OK' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [execute=' || v_t || ',self_approve=' || v_t2 || '] ';

  -- S6A-51: evidence. A non-SHA-256 checksum is refused (22023). A valid SHA-256 is accepted. Evidence cannot be deleted (DEC-09).
  begin perform public.wf6_val_evidence_register(v_test, null, 'not-a-hash', now()); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin v_id := public.wf6_val_evidence_register(v_test, null, repeat('a', 64), now()); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  begin execute 'reset role'; delete from public.validation_evidence where id = v_id; v_s := 'OK';
  exception when others then v_s := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-51:' || case when v_t = 'ERR:22023' and v_t2 = 'OK' and v_s = 'ERR:23514' then 'PASS' else 'FAIL' end
    || ' [bad_hash=' || v_t || ',good_hash=' || v_t2 || ',delete=' || v_s || '] ';

  -- S6A-52: 0049 SoD trigger on change_controls. demo.qa submits a change and tries to decide it.
  execute 'reset role'; execute 'set local role authenticated';
  begin v_id2 := public.wf6_val_change_submit('S6A change', 'reason', 'impact', 'risk'); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  begin perform public.wf6_val_change_decide(v_id2, 'Approved'); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-52:' || case when v_t = 'OK' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [submit=' || v_t || ',self_decide=' || v_t2 || '] ';

  -- S6A-53: role gating on deviation disposition. Disposition is QA_OFFICER only. AUDITOR cannot; QA_OFFICER can.
  begin v_id3 := public.wf6_val_deviation_record(v_proj, v_test, 'S6A deviation', 'Minor', null); v_t := 'OK';
  exception when others then v_t := 'ERR:' || sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a_aud, 'role', 'authenticated')::text, true);
  execute 'reset role'; execute 'set local role authenticated';
  begin perform public.wf6_val_deviation_disposition(v_id3, 'Accepted'); v_t2 := 'OK';
  exception when others then v_t2 := 'ERR:' || sqlstate; end;
  v_out := v_out || 'S6A-53:' || case when v_t = 'OK' and v_t2 = 'ERR:42501' then 'PASS' else 'FAIL' end || ' [record=' || v_t || ',auditor_dispose=' || v_t2 || '] ';

  -- S6A-54: structure. 27 functions (25 wf6_val_* + 2 helpers; wf6_val_file_list added by 0060, DEC-109). 0 direct grants on the 9 M21 tables (plus change_controls).
  -- 0 anon execute on any wf6/w6 function. 0 new tables. trg_w6_no_delete present on all 9 tables.
  execute 'reset role';
  select count(*) into v_n from information_schema.role_table_grants g where g.table_schema = 'public'
    and g.grantee in ('PUBLIC', 'anon', 'authenticated')
    and g.table_name in ('validation_projects','validation_documents','validation_requirements','validation_risk_assessments',
                         'validation_trace_links','validation_tests','validation_evidence','validation_deviations','change_controls');
  select count(*) into v_b from pg_trigger t where not t.tgisinternal and t.tgname = 'trg_w6_no_delete'
    and t.tgrelid::regclass::text in ('validation_projects','validation_documents','validation_requirements','validation_risk_assessments',
                                      'validation_trace_links','validation_tests','validation_evidence','validation_deviations','change_controls');
  select count(*) into v_a from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and (p.proname like 'wf6\_val\_%' escape '\' or p.proname like 'w6\_val\_%' escape '\');
  select count(*) into v_s from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and (p.proname like 'wf6\_%' escape '\' or p.proname like 'w6\_%' escape '\')
      and has_function_privilege('anon', p.oid, 'execute');
  v_out := v_out || 'S6A-54:' || case when v_n = 0 and v_b = 9 and v_a = 27 and v_s::integer = 0 then 'PASS' else 'FAIL' end
    || ' [direct_grants=' || v_n || ',no_delete=' || v_b || ',functions=' || v_a || ',anon_exec=' || v_s || '] ';

  -- S6A-55: FK repoint. Both test_id FKs reference validation_tests(id), not test_definitions.
  select count(*) into v_n from pg_constraint c
   where c.conname in ('validation_trace_links_test_id_fkey', 'validation_deviations_test_id_fkey')
     and c.confrelid = 'public.validation_tests'::regclass;
  v_out := v_out || 'S6A-55:' || case when v_n = 2 then 'PASS' else 'FAIL' end || ' [fk_to_validation_tests=' || v_n || '] ';

  raise exception using errcode = 'P9001', message = 'RESULTS|' || v_out;
end $$;

create or replace function public.run_station6a_m21_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare v_res text; v_line text; v_id text;
begin
  v_res := public.s5b_capture('select public.s6a_m21_case()');
  if v_res not like 'RESULTS|%' then
    return query select 'S6A-48'::text, 'harness error'::text, false, left(v_res, 300);
    return;
  end if;
  for v_line in select unnest(regexp_split_to_array(substring(v_res from 9), ' (?=S6A-[0-9]{2}:)')) loop
    v_id := substring(v_line from '^(S6A-[0-9]{2})');
    return query select v_id, 'Station 6A M21 behaviour test (0056)'::text,
      (v_line like v_id || ':PASS%'), v_line;
  end loop;
end $$;
