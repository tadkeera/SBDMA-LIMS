-- Station 2C-3 DB tests for migration 0025 (read RPCs for M05, M07, M13). Each check is rolled back.
-- Runner: select * from public.run_station2c3_db_tests();
create or replace function public.run_station2c3_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa uuid; v_an uuid; v_pass boolean; v_detail text; v_n bigint; v_other bigint;
begin
  create temp table if not exists s2c3_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s2c3_results;
  select auth_user_id into v_qa from users where username = 'demo.qa';
  select auth_user_id into v_an from users where username = 'demo.analyst';

  -- S2C3-01 QA_OFFICER reads calibrations, courses and instrument/method authorizations (role allowed)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_instrument_calibrations();
    select count(*) into v_n from public.wf_list_training_courses();
    select count(*) into v_n from public.wf_list_instrument_auths();
    select count(*) into v_n from public.wf_list_method_auths();
    v_pass := true; v_detail := 'lists readable';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c3_results values ('S2C3-01', 'QA_OFFICER reads calibrations, courses and authorizations', v_pass, v_detail);
  when others then
    reset role; insert into s2c3_results values ('S2C3-01', 'QA_OFFICER reads calibrations, courses and authorizations', false, sqlerrm);
  end;

  -- S2C3-02 ANALYST blocked from calibrations (42501): PG-RES-CALIBRATION is not an analyst screen
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_instrument_calibrations();
    v_pass := false; v_detail := 'no error';
    reset role; raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c3_results values ('S2C3-02', 'ANALYST blocked from calibrations (42501)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role; insert into s2c3_results values ('S2C3-02', 'ANALYST blocked from calibrations (42501)', true, sqlerrm);
  when others then
    reset role; insert into s2c3_results values ('S2C3-02', 'ANALYST blocked from calibrations (42501)', false, sqlerrm);
  end;

  -- S2C3-03 ANALYST sees only own training records, method/instrument authorizations and assignments (DEC-68 pattern)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_other from public.wf_list_training_records() r
      where r.user_id is distinct from (select id from users where auth_user_id = v_an);
    select count(*) into v_n from public.wf_list_method_auths() m
      where m.user_id is distinct from (select id from users where auth_user_id = v_an);
    select count(*) into v_n from public.wf_list_test_assignments() t
      where t.analyst_id is distinct from (select id from users where auth_user_id = v_an);
    v_pass := v_other = 0 and v_n = 0; v_detail := 'foreign rows=' || (v_other + v_n);
    reset role; raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c3_results values ('S2C3-03', 'ANALYST sees own rows only (training, method auth, assignments)', v_pass, v_detail);
  when others then
    reset role; insert into s2c3_results values ('S2C3-03', 'ANALYST sees own rows only (training, method auth, assignments)', false, sqlerrm);
  end;

  -- S2C3-04 anon has no EXECUTE on any 2C-3 read function
  select count(*) into v_n from (values
      ('public.wf_list_instrument_calibrations()'), ('public.wf_list_instrument_auths()'), ('public.wf_list_method_auths()'),
      ('public.wf_list_competencies()'), ('public.wf_list_training_courses()'), ('public.wf_list_training_records()'),
      ('public.wf_list_chromatography_columns()'), ('public.wf_list_test_assignments()')) f(sig)
    where has_function_privilege('anon', f.sig, 'EXECUTE');
  insert into s2c3_results values ('S2C3-04', 'anon has no EXECUTE on the 8 read functions', v_n = 0, 'anon executable=' || v_n);

  return query select r.test_id, r.description, r.passed, r.detail from s2c3_results r order by r.test_id;
end $$;
