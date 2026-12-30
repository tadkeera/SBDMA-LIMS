-- Wave 2 DB tests (Station 2A, DEC-68). Run with tools/sb_query.py.
-- Each check writes inside a sub-transaction that is rolled back, so the run leaves no data behind.
-- Refusal checks compare the returned code AND the audit row written for the refusal.
-- Needs the fixture (tools/seed_w2_fixture.py) for the SIMULATED sample, instruments and authorizations.
-- Returns (test_id, description, passed, detail). Runner: select * from public.run_wave2_db_tests();

create or replace function public.run_wave2_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_sample uuid; v_test_list uuid; v_test_assay uuid; v_mv1 uuid; v_mv_draft uuid; v_sv1 uuid; v_sv_draft uuid;
  v_ok uuid; v_exp uuid; v_fixture_assignment uuid; v_dm uuid; v_tc uuid; v_io uuid; v_qa uuid; v_an uuid;
  n_audit_before bigint; c_dm uuid; c_tc uuid; c_io uuid; c_qa uuid; c_an_auth uuid; c_dm_auth uuid; c_tc_auth uuid; c_io_auth uuid; c_qa_auth uuid; c_an_app bigint;
  c_fake uuid; c_fake_auth uuid; c_fake2 uuid; c_fake2_auth uuid; c_new_ins uuid; c_doc uuid; c_hash text; c_mid uuid; c_mv uuid; c_mt uuid; c_spec uuid;
  r jsonb; v_pass boolean; v_detail text; n_before bigint; n_after bigint; v_n bigint; v_aid uuid; v_auth_id uuid;
  v_claims text; v_now timestamptz := now();
  v_sver integer; c_text uuid;
  w2r record;
begin
  create temp table if not exists w2_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from w2_results;

  select s.id into v_sample from samples s join test_requests t on t.id = s.request_id
    where t.reason = 'SIMULATED OQ-W2 fixture' limit 1;
  select id into v_test_list from test_definitions where code = 'DEMO-TST-LIST';
  select id into v_test_assay from test_definitions where code = 'DEMO-TST-ASSAY';
  select id into v_mv1 from method_versions where version_label = 'SIM-W2-v1';
  select id into v_mv_draft from method_versions where version_label = 'SIM-W2-v2-DRAFT';
  select id into v_sv1 from specification_versions where version_label = 'SIM-W2-v1';
  select id into v_sv_draft from specification_versions where version_label = 'SIM-W2-v2-DRAFT';
  select id into v_ok from instruments where asset_code = 'SIM-W2-OK-01';
  select id into v_exp from instruments where asset_code = 'SIM-W2-EXP-01';
  select id into v_dm from users where username = 'test.dept-manager';
  select id into v_tc from users where username = 'test.training-coordinator';
  select id into v_io from users where username = 'test.instrument-officer';
  select id into v_qa from users where username = 'demo.qa';
  select id into v_an from users where username = 'demo.analyst';
  select id into v_fixture_assignment from test_assignments where sample_id = v_sample and test_id = v_test_assay;
  if v_sample is null or v_ok is null or v_exp is null or v_fixture_assignment is null or v_sv1 is null or v_mv1 is null then
    insert into w2_results values ('W2-PREREQ', 'Wave 2 fixture present', false, 'run tools/seed_w2_fixture.py first');
    return query select w.test_id, w.description, w.passed, w.detail from w2_results w;
    return;
  end if;

  -- ---------------------------------------------------------------- AT-03 assignment gate
  -- W2-AT03-A: a draft method version is refused, with an audit row and no state change
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    insert into test_methods (test_id, method_code) values (v_test_list, 'W2-TMP-DRAFT') returning id into c_mt;
    insert into method_versions (method_id, version_label, approval_status) values (c_mt, 'W2-TMP-DRAFT-v1', 'Draft') returning id into c_mv;
    select count(*) into n_before from audit_events where action = 'ASSIGNMENT_REFUSED';
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, c_mv, v_sv1, v_an, null, gen_random_uuid());
    reset role;
    select count(*) into n_after from audit_events where action = 'ASSIGNMENT_REFUSED';
    v_pass := (r->>'ok')::boolean = false and r->>'code' = 'METHOD_VERSION_NOT_EFFECTIVE'
              and n_after = n_before + 1 and (select status from samples where id = v_sample) = 'Assigned';
    v_detail := 'code=' || coalesce(r->>'code', 'null') || ' audit_delta=' || (n_after - n_before);
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT03-A', 'draft method version refused (METHOD_VERSION_NOT_EFFECTIVE), audit row written', v_pass, v_detail);

  -- W2-AT03-B: an unapproved specification version is refused (checked before the method)
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, v_mv1, v_sv_draft, v_an, null, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'SPEC_VERSION_NOT_APPROVED';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT03-B', 'unapproved specification version refused (SPEC_VERSION_NOT_APPROVED)', v_pass, v_detail);

  -- W2-AT03-C: a method version that belongs to another test is refused
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, v_mv1, v_sv1, v_an, null, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'METHOD_NOT_FOR_TEST';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT03-C', 'method version of another test refused (METHOD_NOT_FOR_TEST)', v_pass, v_detail);

  -- W2-AT03-D: positive path. Effective method, approved spec, qualified analyst: assignment accepted and
  -- both version ids are pinned on the assignment row.
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    insert into test_methods (test_id, method_code) values (v_test_list, 'W2-TMP-OK') returning id into c_mt;
    insert into method_versions (method_id, version_label, approval_status, effective_from)
      values (c_mt, 'W2-TMP-OK-v1', 'Effective', current_date - 1) returning id into c_mv;
    insert into method_authorizations (user_id, method_version_id, valid_from, valid_to, status, granted_by)
      values (v_an, c_mv, current_date - 1, current_date + 30, 'Active', 'W2-TEST');
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, c_mv, v_sv1, v_an, null, gen_random_uuid());
    reset role;
    select count(*) into v_n from test_assignments
      where id = (r->>'assignment_id')::uuid and method_version_id = c_mv and spec_version_id = v_sv1 and analyst_id = v_an;
    v_pass := (r->>'ok')::boolean = true and v_n = 1 and (select status from samples where id = v_sample) = 'Assigned';
    v_detail := 'ok=' || coalesce(r->>'ok', 'null') || ' pinned_rows=' || v_n;
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT03-D', 'effective method, approved spec, qualified analyst: assignment accepted with version ids pinned', v_pass, v_detail);

  -- W2-AT03-E: an analyst cannot assign (no assign permission)
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, v_mv1, v_sv1, v_an, null, gen_random_uuid());
    reset role;
    v_detail := 'returned ' || coalesce(r::text, 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '42501' then reset role; v_pass := sqlerrm like 'FORBIDDEN%'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT03-E', 'analyst cannot assign a test (FORBIDDEN)', v_pass, v_detail);

  -- ---------------------------------------------------------------- AT-04 run-start gate (calibration)
  -- W2-AT04-A: expired calibration blocks the run, the refusal is audited, no run row is written
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    select count(*) into n_before from test_runs where assignment_id = v_fixture_assignment;
    select count(*) into n_audit_before from audit_events where action = 'RUN_START_REFUSED';
    set role authenticated;
    r := wf_start_test_run(v_fixture_assignment, v_exp, gen_random_uuid());
    reset role;
    select count(*) into n_after from test_runs where assignment_id = v_fixture_assignment;
    select count(*) into v_n from audit_events where action = 'RUN_START_REFUSED';
    v_pass := (r->>'ok')::boolean = false and r->>'code' = 'CALIBRATION_EXPIRED'
              and n_after = n_before and v_n = n_audit_before + 1;
    v_detail := 'code=' || coalesce(r->>'code', 'null') || ' runs_delta=' || (n_after - n_before) || ' audit_delta=' || (v_n - n_audit_before);
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT04-A', 'expired calibration blocks the test run (CALIBRATION_EXPIRED), refusal audited, no run row', v_pass, v_detail);

  -- W2-AT04-B: a valid calibration lets the same analyst start the run (positive control)
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_start_test_run(v_fixture_assignment, v_ok, gen_random_uuid());
    reset role;
    select instrument_id into c_mid from test_runs where id = (r->>'run_id')::uuid;
    v_pass := (r->>'ok')::boolean = true and c_mid = v_ok;
    v_detail := 'ok=' || coalesce(r->>'ok', 'null') || ' run_instrument_is_ok=' || coalesce((c_mid = v_ok)::text, 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT04-B', 'valid calibration and authorization: run starts on that instrument (positive control)', v_pass, v_detail);

  -- W2-AT04-C: another ANALYST cannot start a run on someone else's assignment
  v_pass := false; v_detail := null;
  begin
    c_fake_auth := gen_random_uuid();
    insert into auth.users (id, aud, role, email) values (c_fake_auth, 'authenticated', 'authenticated', 'w2.test.other@example.invalid');
    insert into users (identity_provider_id, username, display_name, status, auth_user_id)
      values ('W2-TEST-OTHER', 'w2.test.other-analyst', 'W2 test (rolled back)', 'Active', c_fake_auth)
      returning id into c_fake;
    insert into user_roles (user_id, role_id, scope_type, scope_id)
      select c_fake, r2.id, 'organization', null from roles r2 where r2.code = 'ANALYST';
    v_claims := json_build_object('sub', c_fake_auth::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_start_test_run(v_fixture_assignment, v_ok, gen_random_uuid());
    reset role;
    v_pass := (r->>'ok')::boolean = false and r->>'code' = 'NOT_ASSIGNED_TO_CALLER';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT04-C', 'another analyst cannot start a run on this assignment (NOT_ASSIGNED_TO_CALLER)', v_pass, v_detail);

  -- ---------------------------------------------------------------- AT-05 qualification
  -- W2-AT05-A: an analyst with competency but no method authorization is blocked at assignment
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    insert into auth.users (id, aud, role, email) values (gen_random_uuid(), 'authenticated', 'authenticated', 'w2.test.unq@example.invalid')
      returning id into c_fake2_auth;
    insert into users (identity_provider_id, username, display_name, status, auth_user_id)
      values ('W2-TEST-UNQ', 'w2.test.unqualified', 'W2 test (rolled back)', 'Active', c_fake2_auth)
      returning id into c_fake2;
    insert into competency_assessments (user_id, assessment_type, assessor_user_id, assessed_at, outcome, valid_until)
      values (c_fake2, 'PRACTICAL', v_tc, now(), 'COMPETENT', current_date + 30);
    insert into test_methods (test_id, method_code) values (v_test_list, 'W2-TMP-UNQ') returning id into c_mt;
    insert into method_versions (method_id, version_label, approval_status, effective_from)
      values (c_mt, 'W2-TMP-UNQ-v1', 'Effective', current_date - 1) returning id into c_mv;
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, c_mv, v_sv1, c_fake2, null, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'METHOD_AUTH_MISSING';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-A', 'analyst without method authorization blocked at assignment (METHOD_AUTH_MISSING)', v_pass, v_detail);

  -- W2-AT05-B: an analyst with no competency assessment is blocked at assignment
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    insert into auth.users (id, aud, role, email) values (gen_random_uuid(), 'authenticated', 'authenticated', 'w2.test.nocomp@example.invalid')
      returning id into c_fake2_auth;
    insert into users (identity_provider_id, username, display_name, status, auth_user_id)
      values ('W2-TEST-NOCOMP', 'w2.test.no-competency', 'W2 test (rolled back)', 'Active', c_fake2_auth)
      returning id into c_fake2;
    insert into test_methods (test_id, method_code) values (v_test_list, 'W2-TMP-NC') returning id into c_mt;
    insert into method_versions (method_id, version_label, approval_status, effective_from)
      values (c_mt, 'W2-TMP-NC-v1', 'Effective', current_date - 1) returning id into c_mv;
    set role authenticated;
    r := wf_assign_test(v_sample, (select version from samples where id = v_sample), v_test_list, c_mv, v_sv1, c_fake2, null, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'COMPETENCY_NOT_CURRENT';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-B', 'analyst without a COMPETENT assessment blocked at assignment (COMPETENCY_NOT_CURRENT)', v_pass, v_detail);

  -- W2-AT05-C: a valid calibration does not replace the instrument authorization (INSTRUMENT_AUTH_MISSING)
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_new_ins := wf_create_instrument('W2-TMP-INS', 'SIMULATED', 'W2-TMP-INS', (select department_id from instruments where id = v_ok), gen_random_uuid());
    reset role;
    select content_hash into c_hash from documents where storage_key = 'evidence/calibration_cert/SIM-W2-OK-01.pdf' limit 1;
    set role authenticated;
    c_doc := wf_register_evidence('CALIBRATION_CERT', 'W2 tmp certificate', 'evidence/calibration_cert/SIM-W2-OK-01.pdf', c_hash, gen_random_uuid());
    r := wf_record_calibration(c_new_ins, v_now - interval '1 day', v_now + interval '300 days', 'PASS', c_doc, gen_random_uuid());
    reset role;
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_start_test_run(v_fixture_assignment, c_new_ins, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'INSTRUMENT_AUTH_MISSING';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-C', 'valid calibration without instrument authorization: run blocked (INSTRUMENT_AUTH_MISSING)', v_pass, v_detail);

  -- W2-AT05-D: self-assessment refused (function) and refused by the table constraint
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_tc)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_record_competency(v_tc, 'PRACTICAL', 'COMPETENT', current_date + 30, null, null, gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'SELF_ASSESSMENT'
              and exists (select 1 from pg_constraint where conname = 'ck_competency_assessor_not_self');
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-D', 'self-assessment refused (SELF_ASSESSMENT) and blocked by ck_competency_assessor_not_self', v_pass, v_detail);

  -- W2-AT05-E: self-authorization refused for method and instrument
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_tc)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_request_method_auth(v_tc, v_mv1, current_date, current_date + 30, gen_random_uuid());
    reset role;
    c_mid := null;
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := jsonb_build_object('method', r->>'code', 'instrument', wf_grant_instrument_auth(v_io, v_ok, current_date, current_date + 30, gen_random_uuid())->>'code');
    reset role;
    v_pass := r->>'method' = 'SELF_AUTHORIZATION' and r->>'instrument' = 'SELF_AUTHORIZATION';
    v_detail := r::text;
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-E', 'self-authorization refused for method and instrument (SELF_AUTHORIZATION)', v_pass, v_detail);

  -- W2-AT05-F: four-eyes. The approver is also the requester: refused (FOUR_EYES).
  v_pass := false; v_detail := null;
  begin
    insert into method_authorizations (user_id, method_version_id, valid_from, valid_to, status, created_by, updated_by)
      values (v_an, v_mv1, current_date, current_date + 30, 'Pending', v_dm, v_dm) returning id into v_auth_id;
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := wf_decide_method_auth(v_auth_id, 'APPROVE', 'W2 test', gen_random_uuid());
    reset role;
    v_pass := r->>'code' = 'FOUR_EYES' and (select status from method_authorizations where id = v_auth_id) = 'Pending';
    v_detail := 'code=' || coalesce(r->>'code', 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-AT05-F', 'four-eyes: the requester cannot approve their own authorization (FOUR_EYES)', v_pass, v_detail);

  -- ---------------------------------------------------------------- M07 calibration and evidence
  -- W2-M07-A: an analyst cannot create an instrument
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_new_ins := wf_create_instrument('W2-X', 'x', 'x', null, gen_random_uuid());
    reset role;
    v_detail := 'created';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '42501' then reset role; v_pass := sqlerrm like 'FORBIDDEN%'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-M07-A', 'analyst cannot create an instrument (FORBIDDEN)', v_pass, v_detail);

  -- W2-M07-B: calibration needs a calibration certificate, not any other document
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    select id into c_doc from documents where type <> 'CALIBRATION_CERT' limit 1;
    set role authenticated;
    r := wf_record_calibration(v_ok, v_now - interval '1 day', v_now + interval '300 days', 'PASS', c_doc, gen_random_uuid());
    reset role;
    v_detail := 'returned ' || coalesce(r::text, 'null');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '22023' then reset role; v_pass := sqlerrm = 'CERTIFICATE_REQUIRED'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-M07-B', 'calibration without a certificate document refused (CERTIFICATE_REQUIRED)', v_pass, v_detail);

  -- W2-M07-C: evidence kind is tied to the role (QA cannot register a calibration certificate)
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_qa)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_doc := wf_register_evidence('CALIBRATION_CERT', 'x', 'evidence/calibration_cert/SIM-W2-OK-01.pdf', c_hash, gen_random_uuid());
    reset role;
    v_detail := 'registered';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '42501' then reset role; v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-M07-C', 'QA officer cannot register a calibration certificate (FORBIDDEN_ROLE)', v_pass, v_detail);

  -- W2-M07-D: an evidence key outside the kind folder is refused
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_doc := wf_register_evidence('CALIBRATION_CERT', 'x', 'evidence/sop/SIM-W2-OK-01.pdf', c_hash, gen_random_uuid());
    reset role;
    v_detail := 'registered';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '22023' then reset role; v_pass := sqlerrm = 'KEY_OUTSIDE_KIND'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-M07-D', 'evidence key outside the calibration folder refused (KEY_OUTSIDE_KIND)', v_pass, v_detail);

  -- ---------------------------------------------------------------- BR-15 (partial) and M03
  -- W2-BR15-A: manufacturers are read only through wf_list_manufacturers. The analyst is refused (FORBIDDEN_ROLE),
  -- QA sees the row (non-vacuous). A direct SELECT is refused for every role (no grant; not on the T-DB-09 list).
  v_pass := false; v_detail := null;
  begin
    insert into manufacturers (name, country_code) values ('W2-TEST-MANUF', 'XX') returning id into c_mid;
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    begin
      select count(*) into c_an_app from wf_list_manufacturers();
      v_detail := 'analyst_read_allowed';
    exception when sqlstate '42501' then
      v_detail := sqlerrm; c_an_app := -1;
    end;
    reset role;
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_qa)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    select count(*) into v_n from wf_list_manufacturers() m where m.id = c_mid;
    reset role;
    v_pass := c_an_app = -1 and v_detail = 'FORBIDDEN_ROLE' and v_n = 1
              and not has_table_privilege('authenticated', 'public.manufacturers', 'SELECT');
    v_detail := 'analyst=' || v_detail || ' qa_sees_test_row=' || v_n;
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-BR15-A', 'manufacturers: analyst refused via RPC (FORBIDDEN_ROLE), QA reads, no direct grant (BR-15 partial)', v_pass, v_detail);

  -- W2-BR15-B: the analyst cannot create a manufacturer
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_mid := wf_create_manufacturer('W2-X', 'XX', null, gen_random_uuid());
    reset role;
    v_detail := 'created';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '42501' then reset role; v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-BR15-B', 'analyst cannot create a manufacturer (FORBIDDEN_ROLE)', v_pass, v_detail);

  -- W2-M03-A: a product with an unknown dosage form is refused
  v_pass := false; v_detail := null;
  begin
    v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    c_mid := wf_create_product('W2-X', 'W2 test product', 'NO-SUCH-FORM', null, null, gen_random_uuid());
    reset role;
    v_detail := 'created';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '22023' then reset role; v_pass := sqlerrm = 'UNKNOWN_DOSAGE_FORM'; v_detail := sqlerrm;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-M03-A', 'product with an unknown dosage form refused (UNKNOWN_DOSAGE_FORM)', v_pass, v_detail);

  -- ---------------------------------------------------------------- persisted state from the fixture
  v_pass := false; v_detail := null;
  select count(*) into v_n from test_assignments ta
    join method_versions mv on mv.id = ta.method_version_id join specification_versions sv on sv.id = ta.spec_version_id
    where ta.id = v_fixture_assignment and mv.approval_status = 'Effective' and sv.approved_by is not null;
  v_pass := v_n = 1;
  v_detail := 'fixture assignment pins Effective method and approved spec: ' || v_n;
  insert into w2_results values ('W2-FIX-A', 'fixture assignment pins an Effective method version and an approved spec version', v_pass, v_detail);

  -- ---------------------------------------------------------------- Station 2B (migration 0021, DEC-68 addendum)
  -- W2-S-A: an organization-scoped DEPT_MANAGER is not limited to one department
  v_pass := false; v_detail := null;
  v_claims := json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text;
  perform set_config('request.jwt.claims', v_claims, true);
  v_pass := public.w2_dept_scope_block((select id from departments where code = 'DEMO-MICRO')) is null;
  v_detail := 'org-scoped manager, any department: ' || v_pass;
  insert into w2_results values ('W2-S-A', 'organization-scoped DEPT_MANAGER passes the department scope check', v_pass, v_detail);

  -- W2-S-B: a DEPT_MANAGER scoped to Microbiology cannot assign a Quality Control test (DEPT_SCOPE_MISMATCH, 403 at the API)
  v_pass := false; v_detail := null;
  select id into c_text from test_definitions where code = 'DEMO-TST-TEXT';
  select version into v_sver from samples where id = v_sample;
  begin
    delete from user_roles ur using roles rr where ur.role_id = rr.id and rr.code = 'DEPT_MANAGER'
      and ur.user_id = v_dm and ur.scope_type = 'organization';
    insert into user_roles (user_id, role_id, scope_type, scope_id)
      select v_dm, rr.id, 'department', (select id::text from departments where code = 'DEMO-MICRO')
      from roles rr where rr.code = 'DEPT_MANAGER';
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := public.wf_assign_test(v_sample, v_sver, c_text, v_mv1, v_sv1, v_an, null, gen_random_uuid());
    reset role;
    v_pass := (r->>'ok') = 'false' and (r->>'code') = 'DEPT_SCOPE_MISMATCH';
    v_detail := coalesce(r->>'code', 'no code');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-B', 'DEPT_MANAGER scoped to another department refused (DEPT_SCOPE_MISMATCH)', v_pass, v_detail);

  -- W2-S-C: the same scoped manager cannot change another department's configuration, and the refusal is audited
  v_pass := false; v_detail := null;
  begin
    delete from user_roles ur using roles rr where ur.role_id = rr.id and rr.code = 'DEPT_MANAGER'
      and ur.user_id = v_dm and ur.scope_type = 'organization';
    insert into user_roles (user_id, role_id, scope_type, scope_id)
      select v_dm, rr.id, 'department', (select id::text from departments where code = 'DEMO-MICRO')
      from roles rr where rr.code = 'DEPT_MANAGER';
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := public.wf_update_department((select id from departments where code = 'DEMO-QC'),
           (select version from departments where code = 'DEMO-QC'), 'W2 scope test', null,
           'SIMULATED scope check', gen_random_uuid());
    reset role;
    select count(*) into v_n from audit_events where action = 'DEPARTMENT_REFUSED' and reason = 'DEPT_SCOPE_MISMATCH';
    v_pass := (r->>'code') = 'DEPT_SCOPE_MISMATCH' and v_n >= 1;
    v_detail := coalesce(r->>'code', 'no code') || ' audit_rows=' || v_n;
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-C', 'scoped DEPT_MANAGER cannot edit another department; refusal audited', v_pass, v_detail);

  -- W2-S-D: a stale version is refused with VERSION_CONFLICT (409 at the API); nothing changes
  v_pass := false; v_detail := null;
  perform set_config('request.jwt.claims', v_claims, true);
  begin
    set role authenticated;
    r := public.wf_update_department((select id from departments where code = 'DEMO-QC'), 999999, 'W2 stale', null,
           'SIMULATED stale version', gen_random_uuid());
    reset role;
    v_detail := 'no error';
  exception
    when sqlstate '40001' then reset role; v_pass := sqlerrm = 'VERSION_CONFLICT'; v_detail := sqlerrm;
    when others then reset role; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-D', 'department update with a stale version refused (VERSION_CONFLICT)', v_pass, v_detail);

  -- W2-S-E: an organization-scoped DEPT_MANAGER updates name with the current version and a reason (rolled back)
  v_pass := false; v_detail := null;
  begin
    perform set_config('request.jwt.claims', v_claims, true);
    set role authenticated;
    r := public.wf_update_department((select id from departments where code = 'DEMO-QC'),
           (select version from departments where code = 'DEMO-QC'), 'Quality Control (SIMULATED W2)', null,
           'SIMULATED rename check', gen_random_uuid());
    reset role;
    v_pass := (r->>'ok') = 'true' and (select name from departments where code = 'DEMO-QC') = 'Quality Control (SIMULATED W2)';
    v_detail := coalesce(r->>'ok', 'no ok');
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-E', 'organization-scoped DEPT_MANAGER updates department name (rolled back)', v_pass, v_detail);

  -- W2-L-A / L-B: reference lists are read through role-checked RPCs (no SELECT grant on these tables, T-DB-09)
  v_pass := false; v_detail := null;
  perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_an)::text, 'role', 'authenticated')::text, true);
  begin
    set role authenticated;
    v_n := (select count(*) from public.wf_list_spec_versions());
    reset role;
    v_detail := 'rows=' || v_n;
  exception
    when sqlstate '42501' then reset role; v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    when others then reset role; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-L-A', 'ANALYST refused the specification-version list (FORBIDDEN_ROLE)', v_pass, v_detail);

  v_pass := false; v_detail := null;
  perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text, true);
  begin
    set role authenticated;
    v_n := (select count(*) from public.wf_list_spec_versions() where approved_by is null and version_label = 'SIM-W2-v2-DRAFT');
    v_n := v_n + (select count(*) from public.wf_list_method_versions() where approval_status = 'Effective');
    reset role;
    v_pass := v_n >= 2;
    v_detail := 'draft spec and effective method rows=' || v_n;
  exception
    when others then reset role; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-L-B', 'DEPT_MANAGER reads the seeded Draft spec and Effective method versions', v_pass, v_detail);

  -- W2-S-F / F2: INSTRUMENT_OFFICER may write a calibration certificate folder and nothing else (storage policy)
  v_pass := false; v_detail := null;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    insert into storage.objects (bucket_id, name) values ('sbdma-files', 'evidence/calibration_cert/W2-SIM-' || gen_random_uuid()::text || '.pdf');
    reset role;
    v_pass := true; v_detail := 'calibration_cert folder accepted';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-F', 'INSTRUMENT_OFFICER uploads a calibration certificate to evidence/calibration_cert/', v_pass, v_detail);

  v_pass := false; v_detail := null;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    insert into storage.objects (bucket_id, name) values ('sbdma-files', 'evidence/sop/W2-SIM-' || gen_random_uuid()::text || '.pdf');
    reset role;
    v_detail := 'sop folder accepted for INSTRUMENT_OFFICER';
    raise exception using errcode = 'P0999', message = 'W2ROLLBACK';
  exception
    when sqlstate 'P0999' then null;
    when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused (42501)';
    when others then reset role; v_pass := false; v_detail := 'ERROR ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into w2_results values ('W2-S-F2', 'INSTRUMENT_OFFICER refused for the SOP folder (42501)', v_pass, v_detail);

  return query select w.test_id, w.description, w.passed, w.detail from w2_results w order by w.test_id;
end $$;

revoke all on function public.run_wave2_db_tests() from public, anon, authenticated;
grant execute on function public.run_wave2_db_tests() to postgres;
select * from public.run_wave2_db_tests();
