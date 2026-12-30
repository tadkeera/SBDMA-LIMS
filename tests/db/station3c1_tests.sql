-- Station 3C-1 DB behaviour tests for migration 0032 (M06 spec screens, DEC-76).
-- Each check builds its own fixture as the signed-in role, then rolls back (P9001 trick). Nothing persists.
-- Runner: select * from public.run_station3c1_db_tests();
-- Results are written in the handler, after the rollback, so they survive it.
create or replace function public.run_station3c1_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_qa_auth uuid; v_qa uuid; v_an_auth uuid; v_an uuid; v_tc_auth uuid; v_dm_auth uuid;
  v_spec uuid; v_spec2 uuid; v_ver uuid; v_ver2 uuid; v_ref uuid; v_unit uuid; v_r jsonb; v_pass boolean; v_detail text;
  v_code text; v_n bigint;
begin
  create temp table if not exists s3c1_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s3c1_results;
  select auth_user_id, id into v_qa_auth, v_qa from users where username = 'demo.qa';
  select auth_user_id, id into v_an_auth, v_an from users where username = 'demo.analyst';
  select auth_user_id into v_tc_auth from users where username = 'test.training-coordinator';
  select auth_user_id into v_dm_auth from users where username = 'test.dept-manager';
  select id into v_unit from units_of_measure order by code limit 1;

  -- S3C1-01 (AT-16) approval refused without any regulatory link
  begin
    v_code := 'S3C1-' || substr(gen_random_uuid()::text, 1, 8);
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification(v_code, 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    begin
      v_r := wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
      v_pass := false; v_detail := 'approved without a regulatory link';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'REGULATORY_LINK_REQUIRED'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-01', 'AT-16: approval refused with no regulatory link (REGULATORY_LINK_REQUIRED)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-01', 'AT-16: approval refused with no regulatory link (REGULATORY_LINK_REQUIRED)', false, sqlerrm);
  end;

  -- S3C1-02 (AT-16) a Pending link does not satisfy the rule
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Pending', gen_random_uuid());
    begin
      v_r := wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
      v_pass := false; v_detail := 'approved with a Pending link';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'REGULATORY_LINK_REQUIRED'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-02', 'AT-16: a Pending regulatory link does not allow approval', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-02', 'AT-16: a Pending regulatory link does not allow approval', false, sqlerrm);
  end;

  -- S3C1-03 (AT-16) with an Approved link and limits, approval succeeds and the version is frozen (S3C1-13 below)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
    v_r := wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
    v_pass := (v_r->>'ok') = 'true'
              and exists (select 1 from jsonb_array_elements(wf_list_spec_versions(v_spec)) e where e->>'id' = v_ver::text and (e->>'is_approved')::boolean);
    v_detail := coalesce(v_r::text, 'null');
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-03', 'AT-16: approval succeeds with an Approved link and limits', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-03', 'AT-16: approval succeeds with an Approved link and limits', false, sqlerrm);
  end;

  -- S3C1-04 a second approval of the same version is refused (ALREADY_APPROVED)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
    perform wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
    begin
      perform wf_approve_spec_version(v_ver, 'S3C1 again', gen_random_uuid());
      v_pass := false; v_detail := 'approved twice';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'ALREADY_APPROVED'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-04', 'approving an approved version is refused (ALREADY_APPROVED)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-04', 'approving an approved version is refused (ALREADY_APPROVED)', false, sqlerrm);
  end;

  -- S3C1-05 (BR-03) two approved versions of one specification cannot overlap in time
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
    perform wf_approve_spec_version(v_ver, 'S3C1 approve v1', gen_random_uuid());
    v_ver2 := wf_create_spec_version(v_spec, 'v2', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver2, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    begin
      perform wf_approve_spec_version(v_ver2, 'S3C1 approve v2', gen_random_uuid());
      v_pass := false; v_detail := 'overlapping version approved';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'SPEC_RANGE_OVERLAP'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-05', 'BR-03: overlapping approved versions are refused (SPEC_RANGE_OVERLAP)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-05', 'BR-03: overlapping approved versions are refused (SPEC_RANGE_OVERLAP)', false, sqlerrm);
  end;

  -- S3C1-06 link status outside Pending/Approved is refused
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform wf_link_spec_regulatory(v_spec, v_ref, 'Released', gen_random_uuid());
      v_pass := false; v_detail := 'invalid status accepted';
    exception when sqlstate '22023' then v_pass := sqlerrm = 'APPROVAL_STATUS_INVALID'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-06', 'regulatory link status is limited to Pending or Approved', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-06', 'regulatory link status is limited to Pending or Approved', false, sqlerrm);
  end;

  -- S3C1-07 the same reference cannot be linked twice to one specification (DUPLICATE_LINK)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Pending', gen_random_uuid());
    begin
      perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
      v_pass := false; v_detail := 'duplicate link accepted';
    exception when sqlstate '23505' then v_pass := sqlerrm = 'DUPLICATE_LINK'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-07', 'a reference cannot be linked twice to one specification (DUPLICATE_LINK)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-07', 'a reference cannot be linked twice to one specification (DUPLICATE_LINK)', false, sqlerrm);
  end;

  -- S3C1-08 (BR-15, DEC-71) ANALYST gets an empty specification list, never rows
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_an_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_r := wf_list_specifications();
    v_pass := v_r = '[]'::jsonb; v_detail := v_r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-08', 'ANALYST reads an empty specification list (GAP-3C1-ANALYST-SCOPE)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-08', 'ANALYST reads an empty specification list (GAP-3C1-ANALYST-SCOPE)', false, sqlerrm);
  end;

  -- S3C1-09 a role outside the approved M06 list is refused (FORBIDDEN_ROLE, 403)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_tc_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      v_r := wf_list_specifications();
      v_pass := false; v_detail := 'training coordinator read the list';
    exception when sqlstate '42501' then v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-09', 'TRAINING_COORDINATOR refused on the M06 specification list (FORBIDDEN_ROLE)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-09', 'TRAINING_COORDINATOR refused on the M06 specification list (FORBIDDEN_ROLE)', false, sqlerrm);
  end;

  -- S3C1-10 (DEC-09) an approved specification cannot be disabled (SPEC_IN_USE); an unused one is disabled, not deleted
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_spec2 := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
    perform wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
    declare a_ok boolean := false; b_ok boolean := false; begin
      begin
        perform wf_set_specification_active(v_spec, false, 'S3C1 disable', gen_random_uuid());
      exception when sqlstate 'P0001' then a_ok := sqlerrm = 'SPEC_IN_USE'; v_detail := sqlerrm;
      end;
      perform wf_set_specification_active(v_spec2, false, 'S3C1 disable unused', gen_random_uuid());
      b_ok := exists (select 1 from jsonb_array_elements(wf_list_specifications()) e
                       where e->>'id' = v_spec2::text and (e->>'is_active')::boolean = false);
      v_pass := a_ok and b_ok;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-10', 'DEC-09: approved spec cannot be disabled (SPEC_IN_USE); unused spec is disabled, not deleted', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-10', 'DEC-09: approved spec cannot be disabled (SPEC_IN_USE); unused spec is disabled, not deleted', false, sqlerrm);
  end;

  -- S3C1-11 (F8) limit rows show the unit code read from units_of_measure
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    v_r := wf_list_spec_limits(v_ver);
    v_pass := jsonb_array_length(v_r->'limits') = 1
              and (v_r->'limits'->0->>'unit_code') = (select code from units_of_measure where id = v_unit);
    v_detail := v_r::text;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-11', 'F8: limit rows carry the unit code from units_of_measure', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-11', 'F8: limit rows carry the unit code from units_of_measure', false, sqlerrm);
  end;

  -- S3C1-12 (DEC-67) direct SELECT on the spec tables stays denied to authenticated
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      select count(*) into v_n from specification_versions;
      v_pass := false; v_detail := 'direct SELECT allowed';
    exception when sqlstate '42501' then v_pass := true; v_detail := 'permission denied (42501)';
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-12', 'DEC-67: no direct SELECT on specification_versions for authenticated', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-12', 'DEC-67: no direct SELECT on specification_versions for authenticated', false, sqlerrm);
  end;

  -- S3C1-13 (AT-17) limits are frozen once the version is approved (SPEC_VERSION_LOCKED)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
    reset role;
    v_ref := gen_random_uuid();
    insert into regulatory_references (id, document_ref) values (v_ref, 'S3C1-REF');
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform wf_link_spec_regulatory(v_spec, v_ref, 'Approved', gen_random_uuid());
    perform wf_approve_spec_version(v_ver, 'S3C1 approve', gen_random_uuid());
    begin
      perform wf_set_spec_limit(v_ver, 'P2', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
      v_pass := false; v_detail := 'limit added to an approved version';
    exception when sqlstate 'P0001' then v_pass := sqlerrm = 'SPEC_VERSION_LOCKED'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-13', 'AT-17: limits are frozen after approval (SPEC_VERSION_LOCKED)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-13', 'AT-17: limits are frozen after approval (SPEC_VERSION_LOCKED)', false, sqlerrm);
  end;

  -- S3C1-14 (approved page PG-SPEC-LIMITS) DEPT_MANAGER can no longer add limits (QA_OFFICER only)
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_spec := wf_create_specification('S3C1-' || substr(gen_random_uuid()::text, 1, 8), 'S3C1', 'S3C1', gen_random_uuid());
    v_ver := wf_create_spec_version(v_spec, 'v1', current_date, null, gen_random_uuid());
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_dm_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform wf_set_spec_limit(v_ver, 'P1', 'BETWEEN', 1, 2, v_unit, null, gen_random_uuid());
      v_pass := false; v_detail := 'DEPT_MANAGER added a limit';
    exception when sqlstate '42501' then v_pass := sqlerrm = 'FORBIDDEN_ROLE'; v_detail := sqlerrm;
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-14', 'PG-SPEC-LIMITS: DEPT_MANAGER cannot add a limit (FORBIDDEN_ROLE)', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-14', 'PG-SPEC-LIMITS: DEPT_MANAGER cannot add a limit (FORBIDDEN_ROLE)', false, sqlerrm);
  end;

  -- S3C1-15 (DEC-09) no physical delete on a specification for authenticated
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      delete from specifications where code = 'NO-SUCH-CODE';
      v_pass := false; v_detail := 'delete allowed';
    exception when sqlstate '42501' then v_pass := true; v_detail := 'permission denied (42501)';
    end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-15', 'DEC-09: authenticated cannot physically delete a specification', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-15', 'DEC-09: authenticated cannot physically delete a specification', false, sqlerrm);
  end;

  -- S3C1-16 QA_OFFICER reads a created specification through the list RPC
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', v_qa_auth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_code := 'S3C1-' || substr(gen_random_uuid()::text, 1, 8);
    v_spec := wf_create_specification(v_code, 'S3C1', 'S3C1', gen_random_uuid());
    v_r := wf_list_specifications();
    v_pass := exists (select 1 from jsonb_array_elements(v_r) e where e->>'code' = v_code);
    v_detail := case when v_pass then 'listed' else 'not listed' end;
    reset role;
    raise exception using errcode = 'P9001', message = 'ROLLBACK';
  exception when sqlstate 'P9001' then
    insert into s3c1_results values ('S3C1-16', 'QA_OFFICER reads a new specification through wf_list_specifications', v_pass, v_detail);
  when others then reset role; insert into s3c1_results values ('S3C1-16', 'QA_OFFICER reads a new specification through wf_list_specifications', false, sqlerrm);
  end;

  return query select r.test_id, r.description, r.passed, r.detail from s3c1_results r order by r.test_id;
end $$;
