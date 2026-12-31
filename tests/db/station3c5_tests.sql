-- Station 3C-5 DB checks for migration 0038 (M09 stability read RPCs) and the 0030 write rules they sit beside.
-- Runner: select * from public.run_station3c5_db_tests();
-- The one write check creates a SIMULATED-3C5 chamber. Nothing is deleted (DEC-09).
-- Role switches use request.jwt.claims, as in station3c4_tests.sql. Users are looked up by role code, not by username.
create or replace function public.run_station3c5_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa uuid; v_an uuid; v_dept uuid; v_instr uuid;
  v_tag text := 'SIMULATED-3C5-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
  v_pass boolean; v_detail text; v_n int; v_r jsonb; v_ch uuid; v_site uuid;
  v_wave3 text[] := array['calculation_versions','capa_actions','deviations','documents','eln_entries','eln_entry_steps',
    'inventory_transactions','investigation_actions','oos_cases','qc_runs','quality_events','reagent_lots','reagents',
    'reference_standards','regulatory_references','regulatory_spec_links','run_documents','specification_limits',
    'specification_versions','specifications','stability_chambers','stability_conditions','stability_protocols',
    'stability_studies','stability_timepoints','standard_lots','test_definitions','test_results','test_runs'];
  v_reads text[] := array['wf_list_stability_protocols','wf_list_stability_chambers','wf_list_stability_conditions',
    'wf_list_stability_studies','wf_list_stability_timepoints','wf_list_stability_pull_candidates','wf_list_stability_batches',
    'wf_list_stability_schedule','wf_list_stability_results','wf_stability_trends','wf_stability_report'];
begin
  create temp table if not exists s3c5_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3c5_results;
  select u.auth_user_id into v_qa from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id
   where r.code = 'QA_OFFICER' and u.auth_user_id is not null order by u.username limit 1;
  select u.auth_user_id into v_an from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id
   where r.code = 'ANALYST' and u.auth_user_id is not null order by u.username limit 1;
  select u.auth_user_id into v_dept from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id
   where r.code = 'DEPT_MANAGER' and u.auth_user_id is not null order by u.username limit 1;
  select id into v_site from sites order by code limit 1;
  select u.auth_user_id into v_instr from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id
   where r.code = 'INSTRUMENT_OFFICER' and u.auth_user_id is not null order by u.username limit 1;

  -- S3C5-01 no direct privilege for PUBLIC, anon or authenticated on the 29 wave-3 tables (DEC-67, privilege proof)
  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
   where c.relname = any(v_wave3)
     and (a.grantee = 0 or a.grantee in (select oid from pg_roles where rolname in ('anon', 'authenticated')));
  v_pass := v_n = 0; v_detail := 'direct grants on wave-3 tables: ' || v_n || ' (tables checked: ' || array_length(v_wave3, 1) || ')';
  insert into s3c5_results values ('S3C5-01', 'no direct grant to PUBLIC, anon or authenticated on the 29 wave-3 tables', v_pass, v_detail);

  -- S3C5-02 units_of_measure: authenticated holds SELECT only (F8, DEC-75)
  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
   where c.relname = 'units_of_measure' and a.grantee in (select oid from pg_roles where rolname = 'authenticated') and a.privilege_type <> 'SELECT';
  v_pass := v_n = 0 and has_table_privilege('authenticated', 'public.units_of_measure', 'SELECT');
  insert into s3c5_results values ('S3C5-02', 'units_of_measure: authenticated has SELECT only (F8)', v_pass, 'non-SELECT grants: ' || v_n);

  -- S3C5-03 the 11 read RPCs exist, EXECUTE for authenticated, none for anon or PUBLIC
  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
   where p.proname = any(v_reads)
     and has_function_privilege('authenticated', p.oid, 'EXECUTE')
     and not has_function_privilege('anon', p.oid, 'EXECUTE');
  v_pass := v_n = 11;
  insert into s3c5_results values ('S3C5-03', '11 stability read RPCs: EXECUTE for authenticated, not for anon', v_pass, 'matching: ' || v_n || ' of 11');

  -- S3C5-04 ANALYST refused the protocol list (42501 FORBIDDEN_ROLE; GAP-3C1-ANALYST-SCOPE stays fail-closed)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_list_stability_protocols();
    reset role; v_pass := false; v_detail := 'ANALYST was allowed';
  exception when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-04', 'ANALYST is refused wf_list_stability_protocols (42501)', v_pass, v_detail);

  -- S3C5-05 ANALYST refused the derived study report
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.wf_stability_report(gen_random_uuid());
    reset role; v_pass := false; v_detail := 'ANALYST was allowed';
  exception when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-05', 'ANALYST is refused wf_stability_report (42501)', v_pass, v_detail);

  -- S3C5-06 no session: refused (42501), not an empty list
  begin
    perform set_config('request.jwt.claims', '{}', true);
    set local role authenticated;
    perform public.wf_list_stability_chambers();
    reset role; v_pass := false; v_detail := 'no-session call was allowed';
  exception when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-06', 'call without a session is refused (42501)', v_pass, v_detail);

  -- S3C5-07 QA_OFFICER reads the protocol list and gets an array
  perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    v_r := public.wf_list_stability_protocols();
    reset role; v_pass := jsonb_typeof(v_r) = 'array'; v_detail := 'type ' || jsonb_typeof(v_r);
  exception when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-07', 'QA_OFFICER reads the protocol list (array)', v_pass, v_detail);

  -- S3C5-08 DEPT_MANAGER refused protocol approval (0030: QA_OFFICER only)
  perform set_config('request.jwt.claims', json_build_object('sub', v_dept, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    perform public.wf_approve_stability_protocol(gen_random_uuid(), 'x', gen_random_uuid());
    reset role; v_pass := false; v_detail := 'DEPT_MANAGER was allowed';
  exception when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-08', 'DEPT_MANAGER is refused protocol approval (42501)', v_pass, v_detail);

  -- S3C5-09 DEPT_MANAGER refused chamber creation (0030: QA_OFFICER and INSTRUMENT_OFFICER only)
  perform set_config('request.jwt.claims', json_build_object('sub', v_dept, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    perform public.wf_create_stability_chamber(v_tag || '-DEPT', 'x', null, 25, 2, 60, 5, null, gen_random_uuid());
    reset role; v_pass := false; v_detail := 'DEPT_MANAGER was allowed';
  exception when sqlstate '42501' then reset role; v_pass := true; v_detail := 'refused with 42501';
  when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-09', 'DEPT_MANAGER is refused chamber creation (42501)', v_pass, v_detail);

  -- S3C5-10 INSTRUMENT_OFFICER creates a SIMULATED-3C5 chamber (positive write, tagged)
  perform set_config('request.jwt.claims', json_build_object('sub', v_instr, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    v_ch := public.wf_create_stability_chamber(v_tag, 'SIMULATED chamber ' || v_tag, v_site, 25, 2, 60, 5, null, gen_random_uuid());
    reset role; v_pass := v_ch is not null; v_detail := 'created ' || coalesce(v_ch::text, 'null');
  exception when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-10', 'INSTRUMENT_OFFICER creates a SIMULATED-3C5 chamber', v_pass, v_detail);

  -- S3C5-11 an unknown study gives a NOT_FOUND refusal, not a fake report (QA_OFFICER)
  perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    v_r := public.wf_stability_report(gen_random_uuid());
    reset role; v_pass := v_r->>'ok' = 'false' and v_r->>'code' = 'NOT_FOUND'; v_detail := coalesce(v_r::text, 'null');
  exception when others then reset role; v_pass := false; v_detail := sqlerrm;
  end;
  insert into s3c5_results values ('S3C5-11', 'unknown study returns NOT_FOUND from wf_stability_report', v_pass, v_detail);

  -- S3C5-12 derived outputs are labelled PROVISIONAL and approval is deferred (GAP-11, M11/M12)
  select (pg_get_functiondef('public.wf_stability_report(uuid)'::regprocedure) like '%PROVISIONAL_GAP11%'
      and pg_get_functiondef('public.wf_stability_report(uuid)'::regprocedure) like '%DEFERRED_WAVE4_M11_M12%') into v_pass;
  insert into s3c5_results values ('S3C5-12', 'report is labelled PROVISIONAL and approval is deferred to Wave 4', coalesce(v_pass, false), 'source label check');

  -- S3C5-13 no delete routine exists for stability (DEC-09)
  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
   where p.proname like 'wf_%stability%' and p.proname like '%delete%';
  insert into s3c5_results values ('S3C5-13', 'no delete routine for stability records (DEC-09)', v_n = 0, 'delete routines: ' || v_n);

  -- S3C5-14 the report works for an existing study (regression for the 0038 ambiguity fixed in 0039). Passes only if a study exists.
  select id into v_site from stability_studies order by created_at desc limit 1;
  if v_site is null then
    insert into s3c5_results values ('S3C5-14', 'report returns a summary for an existing study (0039 regression)', false, 'no study exists to test');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa, 'role', 'authenticated')::text, true);
    begin
      set local role authenticated;
      v_r := public.wf_stability_report(v_site);
      reset role; v_pass := v_r->>'study_id' = v_site::text and v_r->>'rule_status' = 'PROVISIONAL_GAP11'; v_detail := 'study_status ' || coalesce(v_r->>'study_status', 'null');
    exception when others then reset role; v_pass := false; v_detail := sqlerrm;
    end;
    insert into s3c5_results values ('S3C5-14', 'report returns a summary for an existing study (0039 regression)', coalesce(v_pass, false), v_detail);
  end if;

  return query select * from s3c5_results order by test_id;
end $$;
