-- Station 3C-3 DB checks for migration 0033 (M10 lab reads). Read-only checks; each runs as the signed-in role and rolls back.
-- Runner: select * from public.run_station3c3_db_tests();
create or replace function public.run_station3c3_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_an_auth uuid; v_an uuid; v_qa_auth uuid; v_tc_auth uuid;
  v_foreign_assignment uuid; v_foreign_run uuid; v_r jsonb; v_pass boolean; v_detail text; v_n bigint;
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

  return query select r.test_id, r.description, r.passed, r.detail from s3c3_results r order by r.test_id;
end $$;
