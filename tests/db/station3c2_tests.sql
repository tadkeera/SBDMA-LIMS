-- Station 3C-2 DB checks for migration 0035 (GAP-3A-DIRECT-SELECT closure). Read-only; each check runs as the signed-in role and rolls back.
-- Runner: select * from public.run_station3c2_db_tests();
create or replace function public.run_station3c2_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_an_auth uuid; v_qa_auth uuid;
  v_pass boolean; v_detail text; v_r jsonb; v_denied int;
begin
  create temp table if not exists s3c2_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3c2_results;
  select auth_user_id into v_an_auth from users where username = 'demo.analyst';
  select auth_user_id into v_qa_auth from users where username = 'demo.qa';

  -- S3C2-01 authenticated has no direct SELECT on the five sensitive tables (GAP-3A-DIRECT-SELECT)
  v_denied := 0;
  foreach v_detail in array array['oos_cases','deviations','capa_actions','quality_events','calculation_versions'] loop
    if not has_table_privilege('authenticated', 'public.' || v_detail, 'SELECT') then v_denied := v_denied + 1; end if;
  end loop;
  v_pass := v_denied = 5; v_detail := 'tables with no authenticated SELECT: ' || v_denied || ' of 5';
  insert into s3c2_results values ('S3C2-01', 'authenticated has no direct SELECT on oos_cases, deviations, capa_actions, quality_events, calculation_versions (DEC-75)', v_pass, v_detail);

  -- S3C2-02 units_of_measure keeps SELECT for authenticated (F8)
  v_pass := has_table_privilege('authenticated', 'public.units_of_measure', 'SELECT');
  insert into s3c2_results values ('S3C2-02', 'units_of_measure keeps SELECT for authenticated (F8, DEC-75)', v_pass, 'has SELECT: ' || v_pass::text);

  -- S3C2-03 a direct read of oos_cases as QA is refused (42501), not just empty
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform 1 from public.oos_cases limit 1;
    reset role;
    v_pass := false; v_detail := 'direct SELECT was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c2_results values ('S3C2-03', 'direct SELECT on oos_cases is refused for QA_OFFICER (42501)', v_pass, v_detail);

  -- S3C2-04 QA_OFFICER can read CAPA actions and quality events through the RPCs
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_capa_actions();
    v_r := jsonb_build_array(v_r, wf_list_quality_events());
    reset role;
    v_pass := jsonb_typeof(v_r->0) = 'array' and jsonb_typeof(v_r->1) = 'array';
    v_detail := 'capa rows: ' || jsonb_array_length(v_r->0) || ', quality rows: ' || jsonb_array_length(v_r->1);
  exception when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c2_results values ('S3C2-04', 'QA_OFFICER reads CAPA actions and quality events through the RPCs', v_pass, v_detail);

  -- S3C2-05 ANALYST is refused the calculation-version RPC (same exclusion as the RLS policy)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_calculation_versions();
    reset role;
    v_pass := false; v_detail := 'ANALYST was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c2_results values ('S3C2-05', 'ANALYST is refused wf_list_calculation_versions (42501)', v_pass, v_detail);

  -- S3C2-06 ANALYST is refused the investigation-action RPC (investigation files are not for ANALYST)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_investigation_actions(null);
    reset role;
    v_pass := false; v_detail := 'ANALYST was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c2_results values ('S3C2-06', 'ANALYST is refused wf_list_investigation_actions (42501)', v_pass, v_detail);

  -- S3C2-07 a caller with no session is refused the new RPCs (UNAUTHENTICATED)
  begin
    perform set_config('request.jwt.claims', '', true);
    set local role authenticated;
    v_r := wf_list_capa_actions();
    reset role;
    v_pass := false; v_detail := 'no-session call was allowed';
  exception when sqlstate '42501' then
    reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then
    reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c2_results values ('S3C2-07', 'no session is refused wf_list_capa_actions (42501)', v_pass, v_detail);

  return query select r.test_id, r.description, r.passed, r.detail from s3c2_results r order by r.test_id;
end $$;
