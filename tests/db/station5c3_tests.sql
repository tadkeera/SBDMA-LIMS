-- Station 5C-3 DB behaviour tests for migration 0047 (DEC-98).
-- Every write happens inside a rolled-back block (P9001 trick). Nothing persists (DEC-09).
-- Runner: select * from public.run_station5c3_db_tests();
-- Helper routines here are named s5c3_* and are dropped by tools/run_db_suites.py (harness drop).
-- The fixture helpers s5b_as_user, s5b_as_postgres, s5b_try and s5b_capture come from station5b_tests.sql.

create or replace function public.s5c3_self_review_case() returns void language plpgsql as $$
declare v_doc uuid; v_ver uuid; v_msg text := 'NO_RESULT';
begin
  select d.id into v_doc from public.documents d order by d.created_at limit 1;
  perform public.s5b_as_user('demo.qa');
  v_ver := public.wf_create_document_version(v_doc, 'S5C3-PROBE-SELF', 'sim://5c3/self', repeat('a', 64), 'S5C3 self review probe');
  begin
    perform public.wf_record_document_review(v_ver, 'REVIEWED', 'S5C3 self review probe');
    v_msg := 'NOT_REFUSED';
  exception when sqlstate '42501' then
    v_msg := 'REFUSED:' || sqlerrm;
  end;
  perform public.s5b_as_postgres();
  raise exception using errcode = 'P9001', message = v_msg;
end $$;

create or replace function public.s5c3_other_review_case() returns void language plpgsql as $$
declare v_doc uuid; v_ver uuid; v_msg text := 'NO_RESULT';
begin
  select d.id into v_doc from public.documents d order by d.created_at limit 1;
  perform public.s5b_as_user('demo.qa');
  v_ver := public.wf_create_document_version(v_doc, 'S5C3-PROBE-OTHER', 'sim://5c3/other', repeat('b', 64), 'S5C3 other review probe');
  perform public.s5b_as_user('test.tech-reviewer');
  begin
    perform public.wf_record_document_review(v_ver, 'REVIEWED', 'S5C3 other reviewer probe');
    v_msg := 'RESULT:OK';
  exception when others then
    v_msg := 'RESULT:ERR:' || sqlstate || ':' || sqlerrm;
  end;
  perform public.s5b_as_postgres();
  raise exception using errcode = 'P9001', message = v_msg;
end $$;

create or replace function public.s5c3_trainco_case() returns void language plpgsql as $$
declare v_doc uuid; v_n integer; v_sop text := 'NO_RESULT'; v_ver text := 'NO_RESULT'; v_rev text := 'NO_RESULT'; v_msg text;
begin
  select d.id into v_doc from public.documents d order by d.created_at limit 1;
  perform public.s5b_as_user('test.training-coordinator');
  begin
    select count(*) into v_n from public.wf_list_documents();
  exception when others then v_n := -1;
  end;
  begin
    perform public.wf_list_sop_assignments(v_doc);
    v_sop := 'OK';
  exception when others then v_sop := sqlstate;
  end;
  begin
    perform public.wf_create_document_version(v_doc, 'S5C3-TC', 'sim://5c3/tc', repeat('c', 64), 'S5C3 coordinator probe');
    v_ver := 'NOT_REFUSED';
  exception when sqlstate '42501' then v_ver := '42501';
  end;
  begin
    perform public.wf_record_document_review(gen_random_uuid(), 'REVIEWED', 'S5C3 coordinator probe');
    v_rev := 'NOT_REFUSED';
  exception when sqlstate '42501' then v_rev := '42501';
  when others then v_rev := 'OTHER:' || sqlstate;
  end;
  perform public.s5b_as_postgres();
  v_msg := 'RESULT:LIST=' || v_n || ';SOP=' || v_sop || ';VERSION=' || v_ver || ';REVIEW=' || v_rev;
  raise exception using errcode = 'P9001', message = v_msg;
end $$;

create or replace function public.run_station5c3_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare v_res text; v_n integer; v_cap text; v_doc uuid;
begin
  create temp table if not exists s5c3_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s5c3_results;
  grant all on s5c3_results to authenticated;

  -- Grants (DEC-67): the two replaced functions are executable by authenticated only.
  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('wf_list_documents', 'wf_record_document_review');
  insert into s5c3_results values ('S5C3-01', 'Grants: the two replaced functions exist once each (0047)', v_n = 2, 'count=' || v_n);

  insert into s5c3_results values ('S5C3-02', 'Grants: anon has no EXECUTE on the replaced functions',
    not has_function_privilege('anon', 'public.wf_list_documents()', 'execute')
    and not has_function_privilege('anon', 'public.wf_record_document_review(uuid,text,text)', 'execute'),
    'checked');
  insert into s5c3_results values ('S5C3-03', 'Grants: authenticated has EXECUTE on the replaced functions',
    has_function_privilege('authenticated', 'public.wf_list_documents()', 'execute')
    and has_function_privilege('authenticated', 'public.wf_record_document_review(uuid,text,text)', 'execute'),
    'checked');

  -- Self review (GAP-5C2-SELF-REVIEW)
  v_cap := public.s5b_capture('select public.s5c3_self_review_case()');
  insert into s5c3_results values ('S5C3-04', 'GAP-5C2-SELF-REVIEW: an author cannot review their own version (SELF_REVIEW_FORBIDDEN, 42501)',
    v_cap like 'REFUSED:SELF_REVIEW_FORBIDDEN%', v_cap);

  v_cap := public.s5b_capture('select public.s5c3_other_review_case()');
  insert into s5c3_results values ('S5C3-05', 'Self review guard: a different reviewer (TECH_REVIEWER) may review a QA version',
    v_cap = 'RESULT:OK', v_cap);

  -- TRAINING_COORDINATOR (D-5C2-4)
  v_cap := public.s5b_capture('select public.s5c3_trainco_case()');
  insert into s5c3_results values ('S5C3-06', 'D-5C2-4: TRAINING_COORDINATOR lists documents and SOP assignments, and is refused version creation and review (42501)',
    v_cap like 'RESULT:LIST=%;SOP=OK;VERSION=42501;REVIEW=42501', v_cap);

  -- Other refusals that the change must not have widened
  select d.id into v_doc from public.documents d order by d.created_at limit 1;
  v_res := public.s5b_try('demo.qa', $q$select public.wf_update_department((select id from public.departments order by code limit 1), (select version from public.departments order by code limit 1), 'S5C3', null, 'S5C3 probe reason', gen_random_uuid())$q$);
  insert into s5c3_results values ('S5C3-07', 'QA_OFFICER cannot update a department (wf_update_department, 42501)', v_res like 'ERR:42501:%', v_res);

  v_res := public.s5b_try('demo.qa', $q$select public.wf_upsert_site('S5C3X', 'S5C3 probe', 'UTC', 'S5C3 probe reason')$q$);
  insert into s5c3_results values ('S5C3-08', 'QA_OFFICER cannot upsert a site (42501)', v_res like 'ERR:42501:%', v_res);

  -- Import: dry run allowed for an allowed entity, refused by the DB check for a regulated entity
  v_res := public.s5b_try('demo.qa', $q$select public.wf_record_import_batch('S5C3-DRY', 'departments', repeat('d', 64), 1, 1, 0, 'S5C3 dry run probe')$q$);
  insert into s5c3_results values ('S5C3-09', 'Import: QA_OFFICER may record a dry run for departments', v_res = 'OK', v_res);

  v_res := public.s5b_try('demo.qa', $q$select public.wf_record_import_batch('S5C3-REG', 'audit_events', repeat('e', 64), 1, 1, 0, 'S5C3 regulated probe')$q$);
  insert into s5c3_results values ('S5C3-10', 'Import: a regulated entity (audit_events) is refused by ck_import_blocks_regulated_records (23514)', v_res like 'ERR:23514:%', v_res);

  perform public.s5b_as_postgres();
  return query select r.test_id, r.description, r.passed, r.detail from s5c3_results r order by r.test_id;
end $$;
