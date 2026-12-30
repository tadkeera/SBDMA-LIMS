-- Station 2C-4b DB tests for migration 0026 (wf_list_sample_evidence; closes GAP-W1-EVIDENCE-LIST).
-- Each check inserts its own evidence fixture (document + link) and rolls back. Nothing persists.
-- Runner: select * from public.run_station2c4b_db_tests();
create or replace function public.run_station2c4b_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa_auth uuid; v_qa uuid; v_an_auth uuid; v_an uuid;
  v_assigned uuid; v_assigned_any uuid; v_unassigned uuid; v_doc uuid; v_pass boolean; v_detail text; v_n bigint;
begin
  create temp table if not exists s2c4b_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s2c4b_results;
  select auth_user_id, id into v_qa_auth, v_qa from users where username = 'demo.qa';
  select auth_user_id, id into v_an_auth, v_an from users where username = 'demo.analyst';
  -- A sample assigned to the analyst (test assignment), and a sample outside the analyst's scope.
  select ta.sample_id into v_assigned from test_assignments ta where ta.analyst_id = v_an limit 1;
  select s.id into v_unassigned from samples s
   where not exists (select 1 from test_assignments ta where ta.sample_id = s.id and ta.analyst_id = v_an)
     and not exists (select 1 from custody_events ce where ce.sample_id = s.id and (ce.from_user_id = v_an or ce.to_user_id = v_an))
   limit 1;

  -- S2C4B-01 QA_OFFICER lists evidence (fixture link on any sample): allowed by role and scope
  begin
    insert into documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
    values ('EVIDENCE', 'S2C4B fixture QA', 'v1', 'Effective', 'evidence/fixture/qa.png', encode(sha256('qa'::bytea), 'hex'), v_qa, v_qa)
    returning id into v_doc;
    select id into v_assigned_any from samples limit 1;
    insert into sample_evidence_links (sample_id, document_id, created_by, updated_by) values (v_assigned_any, v_doc, v_qa, v_qa);
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_sample_evidence(v_assigned_any) r where r.title = 'S2C4B fixture QA';
    v_pass := v_n = 1; v_detail := 'fixture rows=' || v_n;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c4b_results values ('S2C4B-01', 'QA_OFFICER lists sample evidence (allowed role)', v_pass, v_detail);
  when others then
    reset role; insert into s2c4b_results values ('S2C4B-01', 'QA_OFFICER lists sample evidence (allowed role)', false, sqlerrm);
  end;

  -- S2C4B-02 ANALYST assigned to the sample: the list is returned (scope applied, allowed)
  begin
    if v_assigned is null then raise exception 'no assignment for demo.analyst in live data'; end if;
    insert into documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
    values ('EVIDENCE', 'S2C4B fixture assigned', 'v1', 'Effective', 'evidence/fixture/an.png', encode(sha256('an'::bytea), 'hex'), v_qa, v_qa)
    returning id into v_doc;
    insert into sample_evidence_links (sample_id, document_id, created_by, updated_by) values (v_assigned, v_doc, v_qa, v_qa);
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_sample_evidence(v_assigned) r where r.title = 'S2C4B fixture assigned';
    v_pass := v_n = 1; v_detail := 'fixture rows=' || v_n;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c4b_results values ('S2C4B-02', 'ANALYST assigned to the sample reads its evidence', v_pass, v_detail);
  when others then
    reset role; insert into s2c4b_results values ('S2C4B-02', 'ANALYST assigned to the sample reads its evidence', false, sqlerrm);
  end;

  -- S2C4B-03 ANALYST NOT assigned (and no custody link): refused with FORBIDDEN_SCOPE (42501), even with evidence attached
  begin
    if v_unassigned is null then raise exception 'no out-of-scope sample in live data'; end if;
    insert into documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
    values ('EVIDENCE', 'S2C4B fixture unassigned', 'v1', 'Effective', 'evidence/fixture/un.png', encode(sha256('un'::bytea), 'hex'), v_qa, v_qa)
    returning id into v_doc;
    insert into sample_evidence_links (sample_id, document_id, created_by, updated_by) values (v_unassigned, v_doc, v_qa, v_qa);
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.wf_list_sample_evidence(v_unassigned);
    v_pass := false; v_detail := 'no error; rows=' || v_n;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    reset role; insert into s2c4b_results values ('S2C4B-03', 'ANALYST not assigned is refused (FORBIDDEN_SCOPE)', v_pass, v_detail);
  when sqlstate '42501' then
    reset role; insert into s2c4b_results values ('S2C4B-03', 'ANALYST not assigned is refused (FORBIDDEN_SCOPE)', sqlerrm = 'FORBIDDEN_SCOPE', sqlerrm);
  when others then
    reset role; insert into s2c4b_results values ('S2C4B-03', 'ANALYST not assigned is refused (FORBIDDEN_SCOPE)', false, sqlerrm);
  end;

  -- S2C4B-04 anon cannot execute the function; authenticated can
  begin
    v_pass := not has_function_privilege('anon', 'public.wf_list_sample_evidence(uuid)', 'execute')
          and has_function_privilege('authenticated', 'public.wf_list_sample_evidence(uuid)', 'execute');
    v_detail := 'anon=' || has_function_privilege('anon', 'public.wf_list_sample_evidence(uuid)', 'execute')
             || ' authenticated=' || has_function_privilege('authenticated', 'public.wf_list_sample_evidence(uuid)', 'execute');
    insert into s2c4b_results values ('S2C4B-04', 'anon blocked; authenticated may execute wf_list_sample_evidence', v_pass, v_detail);
  end;

  -- S2C4B-05 no direct SELECT on sample_evidence_links for authenticated (GAP-W1-EVIDENCE-LIST closed by the function, not a grant)
  begin
    v_pass := not has_table_privilege('authenticated', 'public.sample_evidence_links', 'select');
    v_detail := 'authenticated select on sample_evidence_links=' || has_table_privilege('authenticated', 'public.sample_evidence_links', 'select');
    insert into s2c4b_results values ('S2C4B-05', 'no direct SELECT grant on sample_evidence_links for authenticated', v_pass, v_detail);
  end;

  return query select r.test_id, r.description, r.passed, r.detail from s2c4b_results r order by r.test_id;
end $$;
