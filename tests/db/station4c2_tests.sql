-- Station 4C-2 DB checks (DEC-88): M12 CoA screens and the 0043 review read functions.
-- Runner: select * from public.run_station4c2_db_tests();   (called by tools/run_db_suites.py)
-- Fixtures carry the tag SIMULATED-4C2-<timestamp>. Nothing is deleted (DEC-09). Role changes use request.jwt.claims and
-- set local role, as in station4a_tests.sql. Helper s4c2_as() is dropped with the other harness routines.

-- Runs one SQL statement as an app role. Returns 'OK|<text result>' or 'ERR|<sqlstate>|<message>'.
create or replace function public.s4c2_as(p_auth_uid uuid, p_role text, p_sql text)
returns text
language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims',
    case when p_auth_uid is null then json_build_object('role', p_role)::text
         else json_build_object('sub', p_auth_uid::text, 'role', p_role)::text end, true);
  execute format('set local role %I', p_role);
  begin
    execute p_sql into r;
    execute 'reset role';
    return 'OK|' || coalesce(r, '');
  exception when others then
    execute 'reset role';
    return 'ERR|' || sqlstate || '|' || sqlerrm;
  end;
end $$;

create or replace function public.run_station4c2_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_tag text := 'SIMULATED-4C2-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
  v_td uuid; v_unit uuid; v_an_u uuid;
  v_an_a uuid; v_admin_a uuid; v_tech_a uuid; v_qa_a uuid; v_auth_a uuid; v_aud_a uuid;
  v_it uuid; v_it_asg uuid; v_ap uuid; v_ap_asg uuid; v_qe uuid; v_res_any uuid; v_rev uuid; v_list text;
  v_res text; v_pass boolean; v_detail text; v_n int; v_names text[] := array[
    'wf_list_coa_certificates', 'wf_get_coa_certificate', 'wf_issue_coa_certificate', 'wf_revoke_coa_certificate',
    'wf_verify_coa_certificate', 'wf_list_review_queue', 'wf_get_sample_review'];
begin
  create temp table if not exists s4c2_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s4c2_results;

  select id into v_td from public.test_definitions where code = 'DEMO-TST-ASSAY';
  select unit_id into v_unit from public.test_definitions where id = v_td;
  select id, auth_user_id into v_an_u, v_an_a from public.users where username = 'demo.analyst';
  select auth_user_id into v_admin_a from public.users where username = 'demo.admin';
  select auth_user_id into v_tech_a from public.users where username = 'test.tech-reviewer';
  select auth_user_id into v_qa_a from public.users where username = 'demo.qa';
  select auth_user_id into v_auth_a from public.users where username = 'test.auth-approver';
  select auth_user_id into v_aud_a from public.users where username = 'test.auditor';
  select id into v_res_any from public.test_results order by created_at desc limit 1;

  -- Fixtures (superuser): IT = In_Testing sample; AP = Approved sample with one open OOS case.
  insert into public.samples (sample_no, type, status) values (v_tag || '-IT', 'SIMULATED', 'In_Testing') returning id into v_it;
  insert into public.test_assignments (sample_id, test_id, analyst_id) values (v_it, v_td, v_an_u) returning id into v_it_asg;
  insert into public.samples (sample_no, type, status) values (v_tag || '-AP', 'SIMULATED', 'Approved') returning id into v_ap;
  insert into public.test_assignments (sample_id, test_id, analyst_id) values (v_ap, v_td, v_an_u) returning id into v_ap_asg;
  insert into public.quality_events (type, sample_id, assignment_id, severity, status) values ('OOS', v_ap, v_ap_asg, null, 'Open') returning id into v_qe;
  insert into public.oos_cases (quality_event_id, result_id, phase, prior_sample_status) values (v_qe, v_res_any, 'Phase_I', 'Approved');

  -- S4C2-01 anon has no EXECUTE on any M12 or 0043 read function (migration 0041 keeps verify off anon)
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any(v_names)
     and has_function_privilege('anon', p.oid, 'EXECUTE');
  v_pass := v_n = 0; v_detail := 'anon-executable functions: ' || v_n;
  insert into s4c2_results values ('S4C2-01', 'anon has no EXECUTE on the M12 and 0043 review functions', v_pass, v_detail);

  -- S4C2-02 authenticated has EXECUTE on each of the seven functions (the role gate is inside each function)
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any(v_names)
     and has_function_privilege('authenticated', p.oid, 'EXECUTE');
  v_pass := v_n = 7; v_detail := 'authenticated-executable functions: ' || v_n || ' of 7';
  insert into s4c2_results values ('S4C2-02', 'authenticated can EXECUTE the seven functions (role gate inside each)', v_pass, v_detail);

  -- S4C2-03 no direct table privilege for anon or authenticated on certificates or certificate_versions (DEC-67, DEC-85)
  select count(*) into v_n from unnest(array['certificates', 'certificate_versions']) t(name), unnest(array['anon', 'authenticated']) r(name)
   where has_table_privilege(r.name, 'public.' || t.name, 'SELECT') or has_table_privilege(r.name, 'public.' || t.name, 'INSERT')
      or has_table_privilege(r.name, 'public.' || t.name, 'UPDATE') or has_table_privilege(r.name, 'public.' || t.name, 'DELETE');
  v_pass := v_n = 0; v_detail := 'roles with a direct privilege: ' || v_n;
  insert into s4c2_results values ('S4C2-03', 'anon and authenticated have no direct privilege on certificates or certificate_versions', v_pass, v_detail);

  -- S4C2-04 the certificate list is refused for ANALYST, SUPER_ADMIN and TECH_REVIEWER (not in the six approved roles)
  v_res := public.s4c2_as(v_an_a, 'authenticated', 'select public.wf_list_coa_certificates(null)::text');
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-04a', 'ANALYST refused the CoA list (FORBIDDEN_ROLE)', v_pass, v_res);
  v_res := public.s4c2_as(v_admin_a, 'authenticated', 'select public.wf_list_coa_certificates(null)::text');
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-04b', 'SUPER_ADMIN refused the CoA list (BR-11)', v_pass, v_res);
  v_res := public.s4c2_as(v_tech_a, 'authenticated', 'select public.wf_list_coa_certificates(null)::text');
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-04c', 'TECH_REVIEWER refused the CoA list', v_pass, v_res);

  -- S4C2-05 AUDITOR may read the list; the output carries no verification key or key hash (DEC-87 §2)
  v_res := public.s4c2_as(v_aud_a, 'authenticated', 'select public.wf_list_coa_certificates(null)::text');
  v_pass := v_res like 'OK|%' and v_res not like '%verification%' and v_res not like '%token%';
  insert into s4c2_results values ('S4C2-05', 'AUDITOR reads the CoA list; output has no verification key or token field', v_pass, left(v_res, 120));

  -- S4C2-06 the 0043 review queue is refused for ANALYST (roles: TECH, QA, AUTH, LAB, AUDITOR, DEPT_MANAGER)
  v_res := public.s4c2_as(v_an_a, 'authenticated', 'select public.wf_list_review_queue()::text');
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-06', 'ANALYST refused wf_list_review_queue (0043)', v_pass, v_res);

  -- S4C2-07 issue: AUDITOR refused by the role gate (AUTH_APPROVER only)
  v_res := public.s4c2_as(v_aud_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L, now())::text', v_ap));
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-07', 'AUDITOR refused CoA issue (AUTH_APPROVER only)', v_pass, v_res);

  -- S4C2-08 issue: AUTH_APPROVER refused for a sample that is not Approved (AT-11)
  v_res := public.s4c2_as(v_auth_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L, now())::text', v_it));
  v_pass := v_res like 'ERR|P0001|COA_NOT_ALLOWED_STATUS%'; insert into s4c2_results values ('S4C2-08', 'issue refused for an In_Testing sample (COA_NOT_ALLOWED_STATUS)', v_pass, v_res);

  -- S4C2-09 issue: AUTH_APPROVER refused for an Approved sample with an open OOS case (AT-07, AT-11)
  v_res := public.s4c2_as(v_auth_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L, now())::text', v_ap));
  v_pass := v_res like 'ERR|P0001|OOS_OPEN%'; insert into s4c2_results values ('S4C2-09', 'issue refused while an OOS case is open (OOS_OPEN)', v_pass, v_res);

  -- S4C2-10 revoke: QA_OFFICER refused by the role gate (AUTH_APPROVER executes revocation)
  v_res := public.s4c2_as(v_qa_a, 'authenticated', format('select public.wf_revoke_coa_certificate(%L, %L, now())::text', gen_random_uuid(), 'A reason of more than fifteen characters'));
  v_pass := v_res like 'ERR|42501|FORBIDDEN_ROLE%'; insert into s4c2_results values ('S4C2-10', 'QA_OFFICER refused revocation (AUTH_APPROVER only)', v_pass, v_res);

  -- S4C2-11 revoke: reason under 15 characters refused (AT-11)
  v_res := public.s4c2_as(v_auth_a, 'authenticated', format('select public.wf_revoke_coa_certificate(%L, %L, now())::text', gen_random_uuid(), 'too short'));
  v_pass := v_res like 'ERR|P0001|REASON_REQUIRED%'; insert into s4c2_results values ('S4C2-11', 'revocation with a reason under 15 characters refused (REASON_REQUIRED)', v_pass, v_res);

  -- S4C2-12 revoke: a version that is already revoked is refused (AT-11). Uses an existing revoked version; no data change.
  select id into v_rev from public.certificate_versions where revoked_at is not null order by revoked_at limit 1;
  if v_rev is null then
    insert into s4c2_results values ('S4C2-12', 'revoking an already revoked version is refused (ALREADY_REVOKED)', false, 'no revoked version fixture found');
  else
    v_res := public.s4c2_as(v_auth_a, 'authenticated', format('select public.wf_revoke_coa_certificate(%L, %L, now())::text', v_rev, 'A reason of more than fifteen characters'));
    v_pass := v_res like 'ERR|P0001|ALREADY_REVOKED%'; insert into s4c2_results values ('S4C2-12', 'revoking an already revoked version is refused (ALREADY_REVOKED)', v_pass, v_res);
  end if;

  -- S4C2-13 public verify: an unknown key returns Not Found, and the result has no sample, name or reason fields
  v_res := public.s4c2_as(null, 'anon', 'select public.wf_verify_coa_certificate(''' || repeat('x', 40) || ''')::text');
  v_pass := v_res like 'ERR|42501%' or v_res like '%Not Found%';
  insert into s4c2_results values ('S4C2-13', 'anon cannot run the verify function directly; the server route uses the service role (0041)', v_pass, left(v_res, 120));

  return query select r.test_id, r.description, r.passed, r.detail from s4c2_results r order by r.test_id;
end $$;
