-- Station 3C-3 DB checks for migration 0033 (M10 lab reads). Read-only checks; each runs as the signed-in role and rolls back.
-- Runner: select * from public.run_station3c3_db_tests();
create or replace function public.run_station3c3_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_an_auth uuid; v_an uuid; v_qa_auth uuid; v_tc_auth uuid;
  v_foreign_assignment uuid; v_foreign_run uuid; v_r jsonb; v_list jsonb; v_pass boolean; v_detail text; v_n bigint;
begin
  create temp table if not exists s3c3_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3c3_results;
  select auth_user_id, id into v_an_auth, v_an from users where username = 'demo.analyst';
  select auth_user_id into v_qa_auth from users where username = 'demo.qa';
  select auth_user_id into v_tc_auth from users where username = 'test.training-coordinator';

  -- S3C3-01 ANALYST sees only runs on own assignments. Fixture: a foreign assignment and run created in this block (rolled back).
  begin
    insert into test_assignments (sample_id, test_id, method_version_id, spec_version_id, analyst_id, instrument_id)
      select sample_id, test_id, method_version_id, spec_version_id, (select id from users where username = 'demo.qa'), instrument_id
        from test_assignments limit 1 returning id into v_foreign_assignment;
    insert into test_runs (assignment_id, run_no, status) values (v_foreign_assignment, 901, 'Planned') returning id into v_foreign_run;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_test_runs(null);
    reset role;
    v_pass := not exists (select 1 from jsonb_array_elements(v_r) e where (e->>'id')::uuid = v_foreign_run)
              and exists (select 1 from jsonb_array_elements(v_r) e where (e->>'assignment_id')::uuid <> v_foreign_assignment);
    v_detail := 'foreign run hidden: ' || (not exists (select 1 from jsonb_array_elements(v_r) e where (e->>'id')::uuid = v_foreign_run))::text || ', own rows returned: ' || jsonb_array_length(v_r);
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-01', 'ANALYST does not see a run on another analyst''s assignment (BR-15, DEC-71)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-01', 'ANALYST does not see a run on another analyst''s assignment (BR-15, DEC-71)', false, sqlerrm);
  end;

  -- S3C3-02 ANALYST gets no results for a foreign run (fixture as in S3C3-01)
  begin
    insert into test_assignments (sample_id, test_id, method_version_id, spec_version_id, analyst_id, instrument_id)
      select sample_id, test_id, method_version_id, spec_version_id, (select id from users where username = 'demo.qa'), instrument_id
        from test_assignments limit 1 returning id into v_foreign_assignment;
    insert into test_runs (assignment_id, run_no, status) values (v_foreign_assignment, 902, 'Planned') returning id into v_foreign_run;
    insert into test_results (run_id, test_definition_id, unit_id, parameter, value_numeric, entered_by, version_no)
      select v_foreign_run, td.id, td.unit_id, 'FIXTURE', 1, 'fixture', 1 from test_definitions td where td.result_type = 'NUMERIC' limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_test_results(v_foreign_run);
    reset role;
    v_pass := v_r = '[]'::jsonb; v_detail := 'returned ' || jsonb_array_length(v_r) || ' rows for a foreign run';
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-02', 'ANALYST gets no results for a run on another analyst''s assignment', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-02', 'ANALYST gets no results for a run on another analyst''s assignment', false, sqlerrm);
  end;

  -- S3C3-03 QA_OFFICER sees every run (no scope filter)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_test_runs(null);
    reset role;
    select count(*) into v_n from test_runs;
    v_pass := jsonb_array_length(v_r) = v_n; v_detail := 'returned ' || jsonb_array_length(v_r) || ' of ' || v_n;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-03', 'QA_OFFICER sees every run', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-03', 'QA_OFFICER sees every run', false, sqlerrm);
  end;

  -- S3C3-04 TRAINING_COORDINATOR is refused (FORBIDDEN_ROLE)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      v_r := wf_list_test_runs(null);
      v_pass := false; v_detail := 'training coordinator read runs';
    exception when sqlstate '42501' then v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-04', 'TRAINING_COORDINATOR refused on the run list (FORBIDDEN_ROLE)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-04', 'TRAINING_COORDINATOR refused on the run list (FORBIDDEN_ROLE)', false, sqlerrm);
  end;

  -- S3C3-05 no direct SELECT on test_runs for authenticated
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      select count(*) into v_n from test_runs;
      v_pass := false; v_detail := 'direct SELECT allowed';
    exception when sqlstate '42501' then v_pass := true; v_detail := 'permission denied (42501)';
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-05', 'no direct SELECT on test_runs for authenticated (DEC-67)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-05', 'no direct SELECT on test_runs for authenticated (DEC-67)', false, sqlerrm);
  end;

  -- S3C3-06..10 (migration 0034). Each block rolls back. Writes run as the signed-in role.
  declare v_own_run uuid; v_step jsonb; v_doc jsonb; v_list jsonb; v_hash text := repeat('a', 64);
  begin
    select r.id into v_own_run from test_runs r join test_assignments a on a.id = r.assignment_id
     where a.analyst_id = v_an order by r.id limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_step := wf_record_eln_step(v_own_run, 1, 'Weigh 10.0 mg standard', gen_random_uuid());
    v_list := wf_list_eln_entries(v_own_run);
    reset role;
    v_pass := v_step ? 'entry_id' and jsonb_array_length(v_list) = 1 and jsonb_array_length(v_list->0->'steps') = 1;
    v_detail := 'entry created and step visible: ' || v_pass::text;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-06', 'ANALYST records an ELN step on own run and sees it (AT-04/AT-05 path)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-06', 'ANALYST records an ELN step on own run and sees it (AT-04/AT-05 path)', false, sqlerrm);
  end;

  declare v_own_run uuid; v_err text := 'none';
  begin
    select r.id into v_own_run from test_runs r join test_assignments a on a.id = r.assignment_id
     where a.analyst_id = v_an order by r.id limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_record_eln_step(v_own_run, 1, 'first', gen_random_uuid());
    begin
      perform wf_record_eln_step(v_own_run, 1, 'duplicate', gen_random_uuid());
    exception when others then v_err := sqlerrm;
    end;
    reset role;
    v_pass := v_err like 'STEP_EXISTS%';
    v_detail := 'duplicate step refused: ' || v_err;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-07', 'duplicate ELN step number refused (STEP_EXISTS)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-07', 'duplicate ELN step number refused (STEP_EXISTS)', false, sqlerrm);
  end;

  declare v_err text := 'none';
  begin
    insert into test_assignments (sample_id, test_id, method_version_id, spec_version_id, analyst_id, instrument_id)
      select sample_id, test_id, method_version_id, spec_version_id, (select id from users where username = 'demo.qa'), instrument_id
        from test_assignments limit 1 returning id into v_foreign_assignment;
    insert into test_runs (assignment_id, run_no, status) values (v_foreign_assignment, 903, 'Planned') returning id into v_foreign_run;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform wf_record_eln_step(v_foreign_run, 1, 'not mine', gen_random_uuid());
    exception when others then v_err := sqlerrm;
    end;
    reset role;
    v_pass := v_err like 'NOT_ASSIGNED%';
    v_detail := 'foreign run refused: ' || v_err;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-08', 'ANALYST cannot record a step on another analyst''s run (NOT_ASSIGNED)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-08', 'ANALYST cannot record a step on another analyst''s run (NOT_ASSIGNED)', false, sqlerrm);
  end;

  declare v_own_run uuid; v_err text := 'none'; v_ok jsonb; v_hash text := repeat('a', 64);
  begin
    select r.id into v_own_run from test_runs r join test_assignments a on a.id = r.assignment_id
     where a.analyst_id = v_an order by r.id limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform wf_attach_raw_data(v_own_run, 'bad hash', 'runs/x/1', 'not-a-hash', gen_random_uuid());
    exception when others then v_err := sqlerrm; end;
    v_ok := wf_attach_raw_data(v_own_run, 'HPLC export', 'runs/' || v_own_run || '/raw-1', v_hash, gen_random_uuid());
    v_list := wf_list_run_documents(v_own_run);
    reset role;
    v_pass := v_err like 'RAW_INVALID%' and v_ok ? 'document_id' and jsonb_array_length(v_list) = 1;
    v_detail := 'bad hash refused: ' || (v_err like 'RAW_INVALID%')::text || ', valid attach listed: ' || (jsonb_array_length(v_list) = 1)::text;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-09', 'raw-data metadata: bad SHA-256 refused, valid attach listed (AT-06/AT-04 evidence path)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-09', 'raw-data metadata: bad SHA-256 refused, valid attach listed (AT-06/AT-04 evidence path)', false, sqlerrm);
  end;

  declare v_dev jsonb;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_dev := wf_list_deviations();
    reset role;
    v_pass := v_dev = '[]'::jsonb;
    v_detail := 'analyst deviation list length: ' || jsonb_array_length(v_dev);
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-10', 'ANALYST sees no deviations (fail-closed, DEC-71)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-10', 'ANALYST sees no deviations (fail-closed, DEC-71)', false, sqlerrm);
  end;

  declare v_denied int := 0;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform 1 from run_documents limit 1; exception when sqlstate '42501' then v_denied := v_denied + 1; end;
    begin perform 1 from eln_entries limit 1; exception when sqlstate '42501' then v_denied := v_denied + 1; end;
    begin perform 1 from eln_entry_steps limit 1; exception when sqlstate '42501' then v_denied := v_denied + 1; end;
    reset role;
    v_pass := v_denied = 3; v_detail := 'direct SELECT denied on 3 of 3 tables (42501)';
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c3_results values ('S3C3-11', 'no direct SELECT on run_documents, eln_entries, eln_entry_steps for authenticated (DEC-67)', v_pass, v_detail);
  when others then reset role; insert into s3c3_results values ('S3C3-11', 'no direct SELECT on run_documents, eln_entries, eln_entry_steps for authenticated (DEC-67)', false, sqlerrm);
  end;

  return query select r.test_id, r.description, r.passed, r.detail from s3c3_results r order by r.test_id;
end $$;
