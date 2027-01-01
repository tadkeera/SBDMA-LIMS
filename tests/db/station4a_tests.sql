-- Station 4A DB checks for migration 0040 (M11 review and e-signature, M12 CoA certificates, M14 report reads).
-- Runner: select * from public.run_station4a_db_tests();   (called by tools/run_db_suites.py)
-- Fixtures carry the tag SIMULATED-4A-<timestamp>. Nothing is deleted (DEC-09). Role changes use request.jwt.claims and
-- set local role, as in station3c4_tests.sql. Helper s4a_as() is dropped with the other harness routines.

-- Runs one SQL statement as an app role. Returns 'OK|<text result>' or 'ERR|<sqlstate>|<message>'.
create or replace function public.s4a_as(p_auth_uid uuid, p_role text, p_sql text)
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

create or replace function public.run_station4a_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
#variable_conflict use_column
declare
  v_tag text := 'SIMULATED-4A-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
  v_td uuid; v_unit uuid;
  v_an_u uuid; v_an_a uuid; v_tech_u uuid; v_tech_a uuid; v_qa_u uuid; v_qa_a uuid;
  v_auth_u uuid; v_auth_a uuid; v_admin_a uuid; v_aud_a uuid; v_rec_a uuid;
  v_sa uuid; v_asa uuid; v_runa uuid; v_r1 uuid; v_sb uuid; v_asb uuid; v_runb uuid; v_rb uuid;
  v_oos1 uuid; v_qe1 uuid; v_oos2 uuid; v_qe2 uuid;
  v_res text; v_pass boolean; v_detail text; v_n int; v_status text; v_sig uuid; v_token text; v_cv uuid; v_cert uuid;
  v_j jsonb; v_reports text[] := array['wf_report_sample_intake','wf_report_sample_status','wf_report_tat','wf_report_oos',
    'wf_report_qc','wf_report_productivity','wf_report_instrument_utilization','wf_report_reagent_consumption',
    'wf_report_stability','wf_report_coa'];
  v_nm text;
begin
  create temp table if not exists s4a_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from s4a_results;

  select id into v_td from public.test_definitions where code = 'DEMO-TST-ASSAY';
  select unit_id into v_unit from public.test_definitions where id = v_td;
  select id, auth_user_id into v_an_u, v_an_a from public.users where username = 'demo.analyst';
  select id, auth_user_id into v_tech_u, v_tech_a from public.users where username = 'test.tech-reviewer';
  select id, auth_user_id into v_qa_u, v_qa_a from public.users where username = 'demo.qa';
  select id, auth_user_id into v_auth_u, v_auth_a from public.users where username = 'test.auth-approver';
  select auth_user_id into v_admin_a from public.users where username = 'demo.admin';
  select auth_user_id into v_aud_a from public.users where username = 'test.auditor';
  select auth_user_id into v_rec_a from public.users where username = 'test.reception';

  -- Fixtures (superuser): sample A is the main flow; sample B is for the self-review test.
  insert into public.samples (sample_no, type, status) values (v_tag || '-A', 'SIMULATED', 'In_Testing') returning id into v_sa;
  insert into public.test_assignments (sample_id, test_id, analyst_id) values (v_sa, v_td, v_an_u) returning id into v_asa;
  insert into public.test_runs (assignment_id, status, run_no) values (v_asa, 'Running', 1) returning id into v_runa;
  insert into public.samples (sample_no, type, status) values (v_tag || '-B', 'SIMULATED', 'In_Testing') returning id into v_sb;
  insert into public.test_assignments (sample_id, test_id, analyst_id) values (v_sb, v_td, v_tech_u) returning id into v_asb;
  insert into public.test_runs (assignment_id, status, run_no) values (v_asb, 'Running', 1) returning id into v_runb;

  -- S4A-01 no direct privilege for anon or authenticated on the M11/M12 tables and wave4_controls (DEC-67)
  select count(*) into v_n from unnest(array['result_reviews', 'electronic_signatures', 'certificates',
           'certificate_versions', 'wave4_controls']) t(name), unnest(array['anon', 'authenticated']) r(name)
   where has_table_privilege(r.name, 'public.' || t.name, 'SELECT') or has_table_privilege(r.name, 'public.' || t.name, 'INSERT')
      or has_table_privilege(r.name, 'public.' || t.name, 'UPDATE') or has_table_privilege(r.name, 'public.' || t.name, 'DELETE');
  v_pass := v_n = 0; v_detail := 'roles with a direct privilege: ' || v_n;
  insert into s4a_results values ('S4A-01', 'anon and authenticated have no direct privilege on result_reviews, electronic_signatures, certificates, certificate_versions, wave4_controls (DEC-67)', v_pass, v_detail);

  -- S4A-02 authenticated cannot read certificates directly (SELECT revoked; reads go through wf_* functions)
  v_res := public.s4a_as(v_an_a, 'authenticated', 'select count(*)::text from public.certificates');
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-02', 'authenticated direct SELECT on certificates is refused (42501)', v_pass, v_res);

  -- S4A-03 anon has no EXECUTE on any wave-4 function; the public verify routine is for service_role (server route, 4B)
  select count(*) into v_n from pg_proc p
   where p.pronamespace = 'public'::regnamespace and (p.proname like 'wf4\_%' or p.proname like 'wf\_report\_%'
         or p.proname in ('wf_request_technical_review', 'wf_review_result', 'wf_amend_test_result', 'wf_issue_coa_certificate',
                          'wf_revoke_coa_certificate', 'wf_list_coa_certificates', 'wf_get_coa_certificate', 'wf_coa_status_counts'))
     and has_function_privilege('anon', p.oid, 'EXECUTE');
  v_pass := v_n = 0 and has_function_privilege('service_role', 'public.wf_verify_coa_certificate(text)', 'EXECUTE')
        and not has_function_privilege('anon', 'public.wf_verify_coa_certificate(text)', 'EXECUTE');
  insert into s4a_results values ('S4A-03', 'anon has no EXECUTE on any wave-4 function; verify is executable by service_role only (0041)', v_pass, 'anon-executable wave-4 routines: ' || v_n);

  -- S4A-04 self-review refused (SoD). Tech reviewer enters the result on sample B, requests review, then tries to approve it.
  v_res := public.s4a_as(v_tech_a, 'authenticated', format('select (public.wf_record_test_result(%L,%L,5.5,null,null,%L)->>''result_id'')', v_runb, v_td, v_unit));
  v_rb := split_part(v_res, '|', 2)::uuid;
  v_res := public.s4a_as(v_tech_a, 'authenticated', format('select public.wf_request_technical_review(%L)::text', v_sb));
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',now())::text', v_rb));
  v_pass := v_res like 'ERR|42501|%SELF_REVIEW_FORBIDDEN%';
  insert into s4a_results values ('S4A-04', 'self-review of a result the same user entered is refused (42501 SELF_REVIEW_FORBIDDEN)', v_pass, v_res);

  -- Analyst records the main result (12.345 HALF_UP 2 dp = 12.35)
  v_res := public.s4a_as(v_an_a, 'authenticated', format('select (public.wf_record_test_result(%L,%L,12.345,null,null,%L)->>''result_id'')', v_runa, v_td, v_unit));
  v_r1 := split_part(v_res, '|', 2)::uuid;

  -- S4A-05 SUPER_ADMIN refused review (BR-11)
  v_res := public.s4a_as(v_admin_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',now())::text', v_r1));
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-05', 'SUPER_ADMIN is refused review (BR-11)', v_pass, v_res);

  -- S4A-06 AUDITOR (derived role) refused review (DEC-58)
  v_res := public.s4a_as(v_aud_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',now())::text', v_r1));
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-06', 'AUDITOR (derived role) is refused review (DEC-58)', v_pass, v_res);

  -- S4A-07 ANALYST refused review
  v_res := public.s4a_as(v_an_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',now())::text', v_r1));
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-07', 'ANALYST is refused review', v_pass, v_res);

  -- S4A-08 analyst requests technical review (all results present, no OOS)
  v_res := public.s4a_as(v_an_a, 'authenticated', format('select public.wf_request_technical_review(%L)::text', v_sa));
  select status into v_status from public.samples where id = v_sa;
  v_pass := v_res like 'OK|%' and v_status = 'Under_Technical_Review';
  insert into s4a_results values ('S4A-08', 'analyst requests technical review: sample becomes Under_Technical_Review', v_pass, v_res || ' status=' || v_status);

  -- S4A-09 missing re-authentication refused (DEC-16, REAUTH_REQUIRED)
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',null)::text', v_r1));
  v_pass := v_res like 'ERR|42501|%REAUTH_REQUIRED%';
  insert into s4a_results values ('S4A-09', 'review without re-authentication is refused (REAUTH_REQUIRED)', v_pass, v_res);

  -- S4A-10 meaning must match the review step
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Quality Approval'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%MEANING_MISMATCH%';
  insert into s4a_results values ('S4A-10', 'a meaning that does not match the step is refused (MEANING_MISMATCH)', v_pass, v_res);

  -- S4A-11 decision must match the step (TECHNICAL cannot approve at QA level)
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_QA'',null,''Technical Review'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%INVALID_DECISION%';
  insert into s4a_results values ('S4A-11', 'a decision outside the step is refused (INVALID_DECISION)', v_pass, v_res);

  -- S4A-12 MFA control: with require_mfa_aal2 on, an aal1 session is refused (DEC-16). Control reset afterwards.
  update public.wave4_controls set value = 'true' where key = 'require_mfa_aal2';
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',null,''Technical Review'',now())::text', v_r1));
  update public.wave4_controls set value = 'false' where key = 'require_mfa_aal2';
  v_pass := v_res like 'ERR|42501|%MFA_REQUIRED%';
  insert into s4a_results values ('S4A-12', 'with require_mfa_aal2 on, an aal1 session is refused (MFA_REQUIRED)', v_pass, v_res);

  -- S4A-13 tech approves the result: e-signature written with hash and aal; sample moves to Under_QA_Review
  v_res := public.s4a_as(v_tech_a, 'authenticated', format(
    'select public.wf_review_result(%L,''TECHNICAL'',''APPROVED_TECH'',''ok'',''Technical Review'',now())::text', v_r1));
  v_pass := v_res like 'OK|%';
  if v_pass then
    v_sig := (split_part(v_res, '|', 2)::jsonb ->> 'signature_id')::uuid;
    select status into v_status from public.samples where id = v_sa;
    v_pass := v_status = 'Under_QA_Review'
      and exists (select 1 from public.electronic_signatures e where e.id = v_sig and e.meaning = 'Technical Review'
                   and e.record_type = 'TEST_RESULT' and e.record_hash ~ '^[0-9a-f]{64}$' and e.auth_aal = 'aal1');
  end if;
  insert into s4a_results values ('S4A-13', 'technical approval writes an e-signature (meaning, hash, aal) and moves the sample to Under_QA_Review', v_pass, v_res);

  -- S4A-14 FINAL before QA is refused (PRIOR_REVIEW_MISSING); QA approval moves forward
  v_res := public.s4a_as(v_auth_a, 'authenticated', format(
    'select public.wf_review_result(%L,''FINAL'',''APPROVED_FINAL'',null,''Final Approval'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%PRIOR_REVIEW_MISSING%';
  insert into s4a_results values ('S4A-14', 'final approval before QA approval is refused (PRIOR_REVIEW_MISSING)', v_pass, v_res);

  v_res := public.s4a_as(v_qa_a, 'authenticated', format(
    'select public.wf_review_result(%L,''QA'',''APPROVED_QA'',null,''Quality Approval'',now())::text', v_r1));
  v_pass := v_res like 'OK|%';
  insert into s4a_results values ('S4A-14b', 'QA approval recorded after technical approval', v_pass, v_res);

  -- S4A-15 AT-07 gate: an open OOS blocks the final approval (OOS_OPEN)
  insert into public.quality_events (type, sample_id, assignment_id, severity, status) values ('OOS', v_sa, v_asa, null, 'Open') returning id into v_qe1;
  insert into public.oos_cases (quality_event_id, result_id, phase, prior_sample_status) values (v_qe1, v_r1, 'Phase_I', 'In_Testing') returning id into v_oos1;
  v_res := public.s4a_as(v_auth_a, 'authenticated', format(
    'select public.wf_review_result(%L,''FINAL'',''APPROVED_FINAL'',null,''Final Approval'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%OOS_OPEN%';
  insert into s4a_results values ('S4A-15', 'AT-07: an open OOS blocks final approval (OOS_OPEN)', v_pass, v_res);

  -- Close the OOS the same way the 3C-2 close path does (oos phase and quality event both Closed)
  update public.oos_cases set phase = 'Closed' where id = v_oos1;
  update public.quality_events set status = 'Closed' where id = v_qe1;

  -- S4A-16 AUTH_APPROVER final approval: sample becomes Approved
  v_res := public.s4a_as(v_auth_a, 'authenticated', format(
    'select public.wf_review_result(%L,''FINAL'',''APPROVED_FINAL'',null,''Final Approval'',now())::text', v_r1));
  select status into v_status from public.samples where id = v_sa;
  v_pass := v_res like 'OK|%' and v_status = 'Approved';
  insert into s4a_results values ('S4A-16', 'final approval by AUTH_APPROVER moves the sample to Approved', v_pass, v_res || ' status=' || v_status);

  -- S4A-17 QA_OFFICER cannot issue a CoA (AUTH_APPROVER issues)
  v_res := public.s4a_as(v_qa_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L,now())::text', v_sa));
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-17', 'QA_OFFICER cannot issue a CoA (42501)', v_pass, v_res);

  -- S4A-18 AT-07 gate for the CoA: an open OOS blocks issue (OOS_OPEN), even on an Approved sample
  insert into public.quality_events (type, sample_id, assignment_id, severity, status) values ('OOS', v_sa, v_asa, null, 'Open') returning id into v_qe2;
  insert into public.oos_cases (quality_event_id, result_id, phase, prior_sample_status) values (v_qe2, v_r1, 'Phase_I', 'Approved') returning id into v_oos2;
  v_res := public.s4a_as(v_auth_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L,now())::text', v_sa));
  v_pass := v_res like 'ERR|P0001|%OOS_OPEN%';
  insert into s4a_results values ('S4A-18', 'AT-07: an open OOS blocks CoA issue (OOS_OPEN)', v_pass, v_res);
  update public.oos_cases set phase = 'Closed' where id = v_oos2;
  update public.quality_events set status = 'Closed' where id = v_qe2;

  -- S4A-19 AUTH_APPROVER issues the CoA: certificate number, token returned once, sample becomes CoA_Issued
  v_res := public.s4a_as(v_auth_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L,now())::text', v_sa));
  v_pass := v_res like 'OK|%';
  if v_pass then
    v_j := split_part(v_res, '|', 2)::jsonb;
    v_token := v_j ->> 'verification_token';
    v_cert := (v_j ->> 'certificate_id')::uuid;
    select id into v_cv from public.certificate_versions where certificate_id = v_cert and version_no = 1;
    select status into v_status from public.samples where id = v_sa;
    v_pass := (v_j ->> 'certificate_no') like 'CoA-%-%' and length(v_token) >= 40 and v_status = 'CoA_Issued';
  end if;
  insert into s4a_results values ('S4A-19', 'AUTH_APPROVER issues CoA: number CoA-<year>-<seq>, token returned, sample CoA_Issued', v_pass, left(v_res, 200));

  -- S4A-20 the token is not stored; only its SHA-256 is
  select count(*) into v_n from public.certificate_versions where verification_token_hash = v_token;
  v_pass := v_n = 0 and exists (select 1 from public.certificate_versions where id = v_cv
          and verification_token_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  insert into s4a_results values ('S4A-20', 'the verification token is stored as SHA-256 only (AT-12)', v_pass, 'plain-token matches: ' || v_n);

  -- S4A-21 public verification as anon: Valid, only non-confidential keys, no sample identifier
  v_res := public.s4a_as(null, 'service_role', format('select public.wf_verify_coa_certificate(%L)::text', v_token));
  v_j := split_part(v_res, '|', 2)::jsonb;
  v_pass := v_res like 'OK|%' and v_j ->> 'status' = 'Valid'
    and not exists (select 1 from jsonb_object_keys(v_j) k where k not in ('status', 'certificate_no', 'version_no', 'issued_at',
          'revoked_at', 'content_hash_prefix', 'verified_at'))
    and position(v_tag in v_res) = 0;
  insert into s4a_results values ('S4A-21', 'public verification (server route, service_role) returns Valid with only non-confidential fields (AT-12)', v_pass, left(v_res, 200));

  -- S4A-22 unknown token: Not Found
  v_res := public.s4a_as(null, 'service_role', format('select public.wf_verify_coa_certificate(%L)::text', rpad('x', 43, 'y')));
  v_pass := v_res like 'OK|%' and split_part(v_res, '|', 2)::jsonb ->> 'status' = 'Not Found';
  insert into s4a_results values ('S4A-22', 'an unknown token returns Not Found', v_pass, left(v_res, 120));

  -- S4A-22b anon cannot call the verify routine directly (no EXECUTE for anon; only the server route calls it)
  v_res := public.s4a_as(null, 'anon', format('select public.wf_verify_coa_certificate(%L)::text', rpad('x', 43, 'y')));
  v_pass := v_res like 'ERR|42501|%';
  insert into s4a_results values ('S4A-22b', 'anon is refused wf_verify_coa_certificate (42501)', v_pass, left(v_res, 120));

  -- S4A-23 a second CoA for the same sample is refused (sample already CoA_Issued)
  v_res := public.s4a_as(v_auth_a, 'authenticated', format('select public.wf_issue_coa_certificate(%L,now())::text', v_sa));
  v_pass := v_res like 'ERR|P0001|%COA_NOT_ALLOWED_STATUS%';
  insert into s4a_results values ('S4A-23', 'a second CoA for the same sample is refused (COA_NOT_ALLOWED_STATUS)', v_pass, v_res);

  -- S4A-24 amendment: reason of at least 15 characters (REASON_REQUIRED)
  v_res := public.s4a_as(v_qa_a, 'authenticated', format(
    'select public.wf_amend_test_result(%L,12.999,null,''too short'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%REASON_REQUIRED%';
  insert into s4a_results values ('S4A-24', 'amendment without a 15-character reason is refused (REASON_REQUIRED)', v_pass, v_res);

  -- S4A-25 AT-10: an active CoA locks the result against amendment (COA_ACTIVE_LOCK)
  v_res := public.s4a_as(v_qa_a, 'authenticated', format(
    'select public.wf_amend_test_result(%L,12.999,null,''Transcription error found in QA review'',now())::text', v_r1));
  v_pass := v_res like 'ERR|P0001|%COA_ACTIVE_LOCK%';
  insert into s4a_results values ('S4A-25', 'AT-10: an active CoA locks the approved result (COA_ACTIVE_LOCK)', v_pass, v_res);

  -- S4A-26 revoke: reason of at least 15 characters; then a valid revoke. Verification then shows Revoked.
  v_res := public.s4a_as(v_auth_a, 'authenticated', format('select public.wf_revoke_coa_certificate(%L,''short'',now())::text', v_cv));
  v_pass := v_res like 'ERR|P0001|%REASON_REQUIRED%';
  v_res := public.s4a_as(v_auth_a, 'authenticated', format(
    'select public.wf_revoke_coa_certificate(%L,''Issued in error, test data for the 4A suite'',now())::text', v_cv));
  v_pass := v_pass and v_res like 'OK|%';
  v_res := public.s4a_as(null, 'service_role', format('select public.wf_verify_coa_certificate(%L)::text', v_token));
  v_pass := v_pass and split_part(v_res, '|', 2)::jsonb ->> 'status' = 'Revoked';
  insert into s4a_results values ('S4A-26', 'revoke needs a 15-character reason; after revoke, verification shows Revoked', v_pass, left(v_res, 160));

  -- S4A-27 revoking twice is refused
  v_res := public.s4a_as(v_auth_a, 'authenticated', format(
    'select public.wf_revoke_coa_certificate(%L,''Second attempt to revoke, should fail'',now())::text', v_cv));
  v_pass := v_res like 'ERR|P0001|%ALREADY_REVOKED%';
  insert into s4a_results values ('S4A-27', 'a second revoke is refused (ALREADY_REVOKED)', v_pass, v_res);

  -- S4A-28 after revoke, an amendment is allowed: version_no 2 (12.999 -> 13.00), version 1 unchanged, sample back to review
  v_res := public.s4a_as(v_qa_a, 'authenticated', format(
    'select public.wf_amend_test_result(%L,12.999,null,''Transcription error found in QA review'',now())::text', v_r1));
  v_pass := v_res like 'OK|%' and (split_part(v_res, '|', 2)::jsonb ->> 'display') = '13.00';
  select status into v_status from public.samples where id = v_sa;
  v_pass := v_pass and v_status = 'Under_Technical_Review'
    and (select count(*) from public.test_results where run_id = v_runa and test_definition_id = v_td and version_no = 1
          and value_numeric = 12.345 and result_display_value = '12.35') = 1
    and (select count(*) from public.test_results where run_id = v_runa and test_definition_id = v_td and version_no = 2) = 1;
  insert into s4a_results values ('S4A-28', 'after revoke: amendment creates version_no 2 (13.00), keeps version 1 (12.35), sample back to review', v_pass, left(v_res, 160));

  -- S4A-29 result rows cannot be updated (no silent edit, AT-10)
  begin
    update public.test_results set result_display_value = 'x' where id = v_r1;
    v_pass := false; v_detail := 'update allowed';
  exception when sqlstate '23514' then v_pass := true; v_detail := 'refused with 23514';
  end;
  insert into s4a_results values ('S4A-29', 'UPDATE on test_results is refused (AT-10, DEC-14)', v_pass, v_detail);

  -- S4A-30 audit_events is append-only (DEC-14)
  begin
    update public.audit_events set action = action where id = (select id from public.audit_events order by created_at desc limit 1);
    v_pass := false; v_detail := 'update allowed';
  exception when sqlstate '23514' then v_pass := true; v_detail := 'UPDATE refused with 23514';
  end;
  begin
    delete from public.audit_events where id = (select id from public.audit_events order by created_at desc limit 1);
    v_pass := v_pass and false; v_detail := v_detail || '; delete allowed';
  exception when sqlstate '23514' then v_detail := v_detail || '; DELETE refused with 23514';
  end;
  insert into s4a_results values ('S4A-30', 'audit_events UPDATE and DELETE are refused (DEC-14)', v_pass, v_detail);

  -- S4A-31 e-signatures and review decisions are append-only (DEC-13, DEC-09)
  begin
    update public.electronic_signatures set meaning = meaning where id = v_sig;
    v_pass := false; v_detail := 'update allowed';
  exception when sqlstate '23514' then v_pass := true; v_detail := 'e-signature UPDATE refused';
  end;
  begin
    update public.result_reviews set comments = 'x' where result_id = v_r1;
    v_pass := v_pass and false; v_detail := v_detail || '; review UPDATE allowed';
  exception when sqlstate '23514' then v_detail := v_detail || '; review UPDATE refused';
  end;
  insert into s4a_results values ('S4A-31', 'electronic_signatures and result_reviews reject UPDATE (append-only)', v_pass, v_detail);

  -- S4A-32 CHECK constraints: meaning, decision, review type/decision pairing
  begin
    insert into public.electronic_signatures (signer_id, meaning, record_type, record_id, signed_at, record_hash)
    values (v_an_u, 'Approved', 'TEST_RESULT', 'x', now(), repeat('a', 64));
    v_pass := false; v_detail := 'bad meaning accepted';
  exception when sqlstate '23514' then v_pass := true; v_detail := 'bad meaning refused (23514)';
  end;
  begin
    insert into public.result_reviews (result_id, reviewer_id, decision, review_type, result_version)
    values (v_r1, v_qa_u, 'SIGNED', 'QA', 1);
    v_pass := v_pass and false; v_detail := v_detail || '; bad decision accepted';
  exception when sqlstate '23514' then v_detail := v_detail || '; bad decision refused (23514)';
  end;
  insert into s4a_results values ('S4A-32', 'CHECKs refuse an unknown meaning and an unknown decision (23514)', v_pass, v_detail);

  -- S4A-33 one effective approval per result and level (unique partial index)
  begin
    insert into public.result_reviews (result_id, reviewer_id, decision, review_type, result_version)
    values (v_r1, v_tech_u, 'APPROVED_TECH', 'TECHNICAL', 1);
    v_pass := false; v_detail := 'duplicate approval accepted';
  exception when sqlstate '23505' then v_pass := true; v_detail := 'duplicate effective approval refused (23505)';
  end;
  insert into s4a_results values ('S4A-33', 'a second effective approval at the same level is refused (23505)', v_pass, v_detail);

  -- S4A-34 revoke fields: a reason under 15 characters is refused by CHECK (23514)
  begin
    update public.certificate_versions set revoke_reason = 'short' where id = v_cv;
    v_pass := false; v_detail := 'short reason accepted';
  exception when sqlstate '23514' then v_pass := true; v_detail := 'short revoke reason refused (23514)';
  end;
  insert into s4a_results values ('S4A-34', 'revoke_reason under 15 characters is refused by CHECK (23514)', v_pass, v_detail);

  -- S4A-35 M14: ANALYST has no access to any of the ten report reads
  v_n := 0;
  foreach v_nm in array v_reports loop
    v_res := public.s4a_as(v_an_a, 'authenticated', format('select public.%I()::text', v_nm));
    if v_res like 'ERR|42501|%' then v_n := v_n + 1; end if;
  end loop;
  v_pass := v_n = 10;
  insert into s4a_results values ('S4A-35', 'ANALYST is refused all ten M14 report reads (42501)', v_pass, 'refused: ' || v_n || ' of 10');

  -- S4A-36 M14: QA reads a report, and the report carries the PROVISIONAL flag
  v_res := public.s4a_as(v_qa_a, 'authenticated', 'select public.wf_report_oos()::text');
  v_pass := v_res like 'OK|%' and split_part(v_res, '|', 2)::jsonb ->> 'provisional' = 'true';
  insert into s4a_results values ('S4A-36', 'QA_OFFICER reads wf_report_oos; output is marked provisional', v_pass, left(v_res, 120));

  -- S4A-37 exec dashboard count: AUDITOR allowed, ANALYST refused; no token or hash in the CoA list
  v_res := public.s4a_as(v_aud_a, 'authenticated', 'select public.wf_coa_status_counts()::text');
  v_pass := v_res like 'OK|%';
  v_res := public.s4a_as(v_an_a, 'authenticated', 'select public.wf_coa_status_counts()::text');
  v_pass := v_pass and v_res like 'ERR|42501|%';
  v_res := public.s4a_as(v_aud_a, 'authenticated', format('select public.wf_list_coa_certificates(%L)::text', v_sa));
  v_pass := v_pass and v_res like 'OK|%' and position('verification' in v_res) = 0 and position('token' in v_res) = 0;
  insert into s4a_results values ('S4A-37', 'AUDITOR reads CoA counts and list; ANALYST refused; no token fields in the list', v_pass, '');

  -- S4A-38 wave4_controls: RLS enabled
  select relrowsecurity into v_pass from pg_class where oid = 'public.wave4_controls'::regclass;
  insert into s4a_results values ('S4A-38', 'wave4_controls has row level security enabled (DEC-09)', coalesce(v_pass, false), '');

  return query select r.test_id, r.description, r.passed, r.detail from s4a_results r order by r.test_id;
end $$;
