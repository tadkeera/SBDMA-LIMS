-- Station 2C-1 DB behavioural tests for migration 0022 (DEC-70).
-- Each check runs in its own block; the block raises a marker exception so every write is rolled back.
-- Nothing is left behind. Runner: select * from public.run_station2c_db_tests();
-- Actors act as their real app users via JWT claims and SET LOCAL ROLE authenticated.

create or replace function public.run_station2c_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_product uuid; v_course uuid; v_course_v integer; v_doc_ok uuid; v_doc_wrong uuid;
  v_rec_auth uuid; v_tc_auth uuid; v_an_auth uuid; v_qa_auth uuid; v_stu uuid;
  r jsonb; v_pass boolean; v_detail text; v_n bigint; v_sql text;
  v_user uuid; r2 jsonb; r3 jsonb; v_pass_active boolean; v_mv1 uuid; v_mv_draft uuid;
begin
  create temp table if not exists s2c_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s2c_results;

  select id into v_product from products limit 1;
  select auth_user_id into v_rec_auth from users where username = 'test.reception';
  select auth_user_id into v_tc_auth from users where username = 'test.training-coordinator';
  select auth_user_id into v_an_auth from users where username = 'demo.analyst';
  select auth_user_id into v_qa_auth from users where username = 'demo.qa';
  select id into v_user from users where username = 'demo.analyst';
  select id into v_stu from users where username = 'test.dept-manager';
  select d.id into v_doc_ok from documents d where d.type = 'TRAINING_RECORD' limit 1;
  select d.id into v_doc_wrong from documents d where d.type <> 'TRAINING_RECORD' limit 1;
  if v_product is null or v_doc_ok is null or v_doc_wrong is null or v_rec_auth is null or v_tc_auth is null then
    insert into s2c_results values ('S2C-SETUP', 'fixtures present', false, 'missing product, documents or test users');
    return query select * from s2c_results;
    return;
  end if;

  -- helper pattern per check: act as a user inside a block that always raises the marker
  -- S2C-01: RECEPTION creates a batch (ok true)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_create_batch(v_product, 'S2C-BATCH-A', date '2026-01-01', date '2028-01-01');
    v_pass := (r->>'ok')::boolean is true and exists (select 1 from public.batches where id = (r->>'batch_id')::uuid);
    v_detail := r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-01', 'RECEPTION_OFFICER creates a batch; row exists', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-01', 'RECEPTION_OFFICER creates a batch; row exists', false, sqlerrm);
  end;

  -- S2C-02: duplicate batch number returns DUPLICATE_BATCH (ok false), not an exception, and writes no second row
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_create_batch(v_product, 'S2C-BATCH-B', null, null);
    r := public.wf_create_batch(v_product, 'S2C-BATCH-B', null, null);
    select count(*) into v_n from public.batches where product_id = v_product and batch_no = 'S2C-BATCH-B';
    v_pass := (r->>'ok')::boolean is false and r->>'code' = 'DUPLICATE_BATCH' and v_n = 1;
    v_detail := r::text || ' rows=' || v_n;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-02', 'duplicate batch returns DUPLICATE_BATCH and no second row', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-02', 'duplicate batch returns DUPLICATE_BATCH and no second row', false, sqlerrm);
  end;

  -- S2C-03: ANALYST cannot create a batch (FORBIDDEN_ROLE, SQLSTATE 42501)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_create_batch(v_product, 'S2C-BATCH-X', null, null);
    v_pass := false; v_detail := 'no error raised';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-03', 'ANALYST blocked from batch creation (42501)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role;
    insert into s2c_results values ('S2C-03', 'ANALYST blocked from batch creation (42501)', true, sqlerrm);
  when others then
    reset role;
    insert into s2c_results values ('S2C-03', 'ANALYST blocked from batch creation (42501)', false, sqlerrm);
  end;

  -- S2C-04: course create, then update with a stale version returns VERSION_CONFLICT
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_create_training_course('S2C-CRS-1', 'S2C course', 'test');
    v_course := (r->>'course_id')::uuid;
    reset role;
    select version into v_course_v from public.training_courses where id = v_course;
    set local role authenticated;
    r := public.wf_update_training_course(v_course, v_course_v + 5, 'changed', null, null);
    v_pass := (r->>'ok')::boolean is false and r->>'code' = 'VERSION_CONFLICT';
    v_detail := r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-04', 'course update with stale version returns VERSION_CONFLICT', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-04', 'course update with stale version returns VERSION_CONFLICT', false, sqlerrm);
  end;

  -- S2C-05: course update with the current version succeeds and bumps the version
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_create_training_course('S2C-CRS-2', 'S2C course 2', 'test');
    v_course := (r->>'course_id')::uuid;
    reset role;
    select version into v_course_v from public.training_courses where id = v_course;
    set local role authenticated;
    r := public.wf_update_training_course(v_course, v_course_v, 'changed', 'desc', false);
    reset role;
    select version, active into v_n, v_pass from public.training_courses where id = v_course;
    v_pass := (r->>'ok')::boolean is true and v_n = v_course_v + 1 and v_pass is false;
    set local role authenticated;
    v_detail := r::text || ' version=' || v_n;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-05', 'course update with current version succeeds and bumps version', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-05', 'course update with current version succeeds and bumps version', false, sqlerrm);
  end;

  -- S2C-06: training record with a wrong document type raises DOCUMENT_TYPE_MISMATCH (22023)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_create_training_course('S2C-CRS-3', 'S2C course 3', 'test');
    v_course := (r->>'course_id')::uuid;
    perform public.wf_record_training(v_stu, v_course, now(), now() + interval '1 year', v_doc_wrong);
    v_pass := false; v_detail := 'no error raised';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-06', 'training record with wrong document type is refused', v_pass, v_detail);
  when sqlstate '22023' then
    reset role;
    insert into s2c_results values ('S2C-06', 'training record with wrong document type is refused', sqlerrm = 'DOCUMENT_TYPE_MISMATCH', sqlerrm);
  when others then
    reset role;
    insert into s2c_results values ('S2C-06', 'training record with wrong document type is refused', false, sqlerrm);
  end;

  -- S2C-07: training record with a correct TRAINING_RECORD document and a valid course writes one row
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_create_training_course('S2C-CRS-4', 'S2C course 4', 'test');
    v_course := (r->>'course_id')::uuid;
    r := public.wf_record_training(v_stu, v_course, now(), now() + interval '1 year', v_doc_ok);
    reset role;
    select count(*) into v_n from public.training_records where course_id = v_course;
    set local role authenticated;
    v_pass := (r->>'ok')::boolean is true and r->>'status' = 'Completed' and v_n = 1;
    v_detail := r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-07', 'training record with correct document is written as Completed', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-07', 'training record with correct document is written as Completed', false, sqlerrm);
  end;

  -- S2C-08: competency assessment with a wrong evidence document type raises DOCUMENT_TYPE_MISMATCH
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_record_competency(v_stu, 'TRAINING', 'PASS', current_date + 365, null, v_doc_wrong);
    v_pass := false; v_detail := 'no error raised';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-08', 'competency with wrong evidence document type is refused', v_pass, v_detail);
  when sqlstate '22023' then
    reset role;
    insert into s2c_results values ('S2C-08', 'competency with wrong evidence document type is refused', sqlerrm = 'DOCUMENT_TYPE_MISMATCH', sqlerrm);
  when others then
    reset role;
    insert into s2c_results values ('S2C-08', 'competency with wrong evidence document type is refused', false, sqlerrm);
  end;

  -- S2C-09: anon has no EXECUTE on the new write RPCs (DEC-67)
  v_pass := not (has_function_privilege('anon', 'public.wf_create_batch(uuid,text,date,date,uuid)', 'EXECUTE')
              or has_function_privilege('anon', 'public.wf_create_training_course(text,text,text,uuid)', 'EXECUTE')
              or has_function_privilege('anon', 'public.wf_update_training_course(uuid,integer,text,text,boolean,uuid)', 'EXECUTE')
              or has_function_privilege('anon', 'public.wf_record_training(uuid,uuid,timestamptz,timestamptz,uuid,uuid)', 'EXECUTE'));
  insert into s2c_results values ('S2C-09', 'anon has no EXECUTE on new write RPCs', v_pass, 'has_function_privilege');

  -- S2C-10: authenticated has no direct write grant on the affected tables (DEC-67)
  select count(*) into v_n from information_schema.role_table_grants
   where grantee = 'authenticated' and table_schema = 'public'
     and table_name in ('batches', 'training_courses', 'training_records')
     and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
  insert into s2c_results values ('S2C-10', 'authenticated has no direct INSERT/UPDATE/DELETE on batches, training_courses, training_records', v_n = 0, 'grants=' || v_n);

  -- S2C-11: the Wave 1 storage insert policy excludes the Wave 2 evidence folders (static policy check)
  select with_check::text into v_detail from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and policyname = 'sbdma_evidence_insert';
  v_pass := v_detail like '%calibration_cert/%' and v_detail like '%training_record/%' and v_detail like '%!~~%';
  insert into s2c_results values ('S2C-11', 'Wave 1 storage insert policy excludes calibration_cert and training_record', v_pass, 'policy text checked');

  -- S2C-12: RECEPTION creates a requester; duplicate code returns DUPLICATE_CODE (ok false)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_upsert_requester(null, null, 'S2C-RQ-1', 'S2C requester', null, true);
    v_pass := (r->>'ok')::boolean is true;
    r2 := public.wf_upsert_requester(null, null, 'S2C-RQ-1', 'dup', null, true);
    v_pass := v_pass and (r2->>'ok')::boolean is false and r2->>'code' = 'DUPLICATE_CODE';
    v_detail := r::text || ' | ' || r2::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-12', 'requester create ok; duplicate code refused (DUPLICATE_CODE)', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-12', 'requester create ok; duplicate code refused (DUPLICATE_CODE)', false, sqlerrm);
  end;

  -- S2C-13: requester update with a stale version returns VERSION_CONFLICT; disable (active false) works without delete
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_upsert_requester(null, null, 'S2C-RQ-2', 'S2C requester 2', null, true);
    v_user := (r->>'requester_id')::uuid;
    reset role;
    select version into v_course_v from public.requesters where id = v_user;
    set local role authenticated;
    r2 := public.wf_upsert_requester(v_user, v_course_v + 9, 'S2C-RQ-2', 'x', null, true);
    v_pass := (r2->>'ok')::boolean is false and r2->>'code' = 'VERSION_CONFLICT';
    r3 := public.wf_upsert_requester(v_user, v_course_v, 'S2C-RQ-2', 'S2C requester 2', null, false);
    reset role;
    select active into v_pass_active from public.requesters where id = v_user;
    v_pass := v_pass and (r3->>'ok')::boolean is true and v_pass_active is false;
    v_detail := r2::text || ' | ' || r3::text;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-13', 'requester stale version refused; disable without delete', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-13', 'requester stale version refused; disable without delete', false, sqlerrm);
  end;

  -- S2C-14: ANALYST cannot write requesters (42501)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_upsert_requester(null, null, 'S2C-RQ-3', 'blocked', null, true);
    v_pass := false; v_detail := 'no error raised';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-14', 'ANALYST blocked from requester writes (42501)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role;
    insert into s2c_results values ('S2C-14', 'ANALYST blocked from requester writes (42501)', true, sqlerrm);
  when others then
    reset role;
    insert into s2c_results values ('S2C-14', 'ANALYST blocked from requester writes (42501)', false, sqlerrm);
  end;

  -- S2C-15: matrix link Approved by QA is refused when the method version is not Effective (AT-16)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    reset role;
    select id into v_mv_draft from method_versions where approval_status = 'Draft' limit 1;
    select id into v_product from products limit 1;
    set local role authenticated;
    r := public.wf_set_matrix_link(null, null, v_product, v_mv_draft, null, null, 'Approved');
    v_pass := (r->>'ok')::boolean is false and r->>'code' = 'METHOD_VERSION_NOT_EFFECTIVE';
    v_detail := r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-15', 'matrix Approved refused for non-Effective method version (AT-16)', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-15', 'matrix Approved refused for non-Effective method version (AT-16)', false, sqlerrm);
  end;

  -- S2C-16: DEPT_MANAGER may save a Draft link but may not Approve it (APPROVAL_REQUIRES_QA)
  begin
    reset role;
    select id into v_product from products limit 1;
    select id into v_mv1 from method_versions where approval_status = 'Effective' limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where username = 'test.dept-manager'), 'role', 'authenticated')::text, true);
    set local role authenticated;
    r := public.wf_set_matrix_link(null, null, v_product, v_mv1, null, null, 'Draft');
    r2 := public.wf_set_matrix_link(null, null, v_product, v_mv1, null, null, 'Approved');
    v_pass := (r->>'ok')::boolean is true and (r2->>'ok')::boolean is false and r2->>'code' = 'APPROVAL_REQUIRES_QA';
    v_detail := r::text || ' | ' || r2::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role;
    insert into s2c_results values ('S2C-16', 'DEPT_MANAGER saves Draft link; Approved refused (APPROVAL_REQUIRES_QA)', v_pass, v_detail);
  when others then
    reset role;
    insert into s2c_results values ('S2C-16', 'DEPT_MANAGER saves Draft link; Approved refused (APPROVAL_REQUIRES_QA)', false, sqlerrm);
  end;

  return query select * from s2c_results order by test_id;
end $$;

select * from public.run_station2c_db_tests();
