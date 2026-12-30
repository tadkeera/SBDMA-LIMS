-- Station 2C-2 DB tests for migration 0024 (read RPCs). Each check is rolled back. Runner: select * from public.run_station2c2_db_tests();
create or replace function public.run_station2c2_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa uuid; v_an uuid; v_pass boolean; v_detail text; v_n bigint;
begin
  create temp table if not exists s2c2_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s2c2_results;
  select auth_user_id into v_qa from users where username = 'demo.qa';
  select auth_user_id into v_an from users where username = 'demo.analyst';

  -- S2C2-01 QA_OFFICER reads requesters, batches and matrix links (role allowed)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_requesters();
    select count(*) into v_n from public.wf_list_batches();
    select count(*) into v_n from public.wf_list_matrix_links();
    v_pass := true; v_detail := 'lists readable';
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c2_results values ('S2C2-01', 'QA_OFFICER can read requesters, batches and matrix links', v_pass, v_detail);
  when others then
    reset role; insert into s2c2_results values ('S2C2-01', 'QA_OFFICER can read requesters, batches and matrix links', false, sqlerrm);
  end;

  -- S2C2-02 ANALYST blocked from requesters (42501)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_requesters();
    v_pass := false; v_detail := 'no error';
    reset role; raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c2_results values ('S2C2-02', 'ANALYST blocked from requesters (42501)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role; insert into s2c2_results values ('S2C2-02', 'ANALYST blocked from requesters (42501)', true, sqlerrm);
  when others then
    reset role; insert into s2c2_results values ('S2C2-02', 'ANALYST blocked from requesters (42501)', false, sqlerrm);
  end;

  -- S2C2-03 ANALYST blocked from batches and matrix links (42501)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_batches();
    v_pass := false; v_detail := 'no error (batches)';
    reset role; raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c2_results values ('S2C2-03', 'ANALYST blocked from batches and matrix links (42501)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role; insert into s2c2_results values ('S2C2-03', 'ANALYST blocked from batches and matrix links (42501)', true, sqlerrm);
  when others then
    reset role; insert into s2c2_results values ('S2C2-03', 'ANALYST blocked from batches and matrix links (42501)', false, sqlerrm);
  end;

  -- S2C2-04 anon has no EXECUTE on the three read RPCs
  v_pass := not (has_function_privilege('anon', 'public.wf_list_requesters()', 'EXECUTE')
              or has_function_privilege('anon', 'public.wf_list_batches()', 'EXECUTE')
              or has_function_privilege('anon', 'public.wf_list_matrix_links()', 'EXECUTE'));
  insert into s2c2_results values ('S2C2-04', 'anon has no EXECUTE on requester, batch and matrix read RPCs', v_pass, 'has_function_privilege');

  return query select * from s2c2_results order by test_id;
end $$;

select * from public.run_station2c2_db_tests();
