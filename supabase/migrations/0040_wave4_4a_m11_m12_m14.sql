-- 0040 Wave 4, Station 4A (DEC-85). Additive for new objects. Does not edit 0001..0039.
-- M11 review, approval and e-signature (AT-07, AT-09, AT-10). M12 CoA certificates (AT-11, AT-12). M14 report reads.
-- Altered objects: result_reviews, electronic_signatures, certificates, certificate_versions. All had 0 rows when checked
-- (live, 2026-12-31), so the type changes and CHECKs are safe.
-- Rules applied: DEC-67 (no direct grants on the new/changed M11/M12 tables), DEC-09 (no physical delete on e-sig, review,
-- result), DEC-13 (e-signature identity, meaning, time, record hash), DEC-14 (audit append-only), DEC-58 (derived roles hold
-- no review, approval or signing right), BR-11 (SUPER_ADMIN never approves or signs in the laboratory workflow).
-- Names: CoA certificate functions are wf_*_coa_certificate(s). wf_list_coa and wf_record_coa stay with 3C-4 (standard CoA).

-- ---------------------------------------------------------------------------
-- 1. Schema
-- ---------------------------------------------------------------------------
alter table public.electronic_signatures
  add column if not exists record_hash text,
  add column if not exists auth_aal text,
  add column if not exists reauth_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_esig_meaning') then
    alter table public.electronic_signatures add constraint ck_esig_meaning check (
      meaning is not null and meaning in ('Technical Review', 'Quality Approval', 'Final Approval', 'CoA Issue', 'CoA Revoke'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_esig_record_type') then
    alter table public.electronic_signatures add constraint ck_esig_record_type check (
      record_type is not null and record_type in ('TEST_RESULT', 'RESULT_AMENDMENT', 'COA_VERSION', 'COA_REVOKE'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_esig_hash') then
    alter table public.electronic_signatures add constraint ck_esig_hash check (record_hash ~ '^[0-9a-f]{64}$');
  end if;
end $$;

alter table public.result_reviews
  add column if not exists review_type text,
  add column if not exists signature_id uuid references public.electronic_signatures(id) on delete restrict,
  add column if not exists result_version integer;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_result_reviews_type') then
    alter table public.result_reviews add constraint ck_result_reviews_type check (
      review_type is not null and review_type in ('TECHNICAL', 'QA', 'FINAL'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_result_reviews_decision') then
    alter table public.result_reviews add constraint ck_result_reviews_decision check (
      decision is not null and decision in ('APPROVED_TECH', 'RETURNED', 'APPROVED_QA', 'APPROVED_FINAL', 'REJECTED_QA'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_result_reviews_type_decision') then
    alter table public.result_reviews add constraint ck_result_reviews_type_decision check (
      (review_type = 'TECHNICAL' and decision in ('APPROVED_TECH', 'RETURNED'))
      or (review_type = 'QA' and decision in ('APPROVED_QA', 'REJECTED_QA', 'RETURNED'))
      or (review_type = 'FINAL' and decision in ('APPROVED_FINAL', 'RETURNED')));
  end if;
end $$;

-- One effective approval per result and level. Returns and rejections stay as history (no unique rule on them).
create unique index if not exists ux_result_reviews_effective
  on public.result_reviews (result_id, review_type)
  where decision in ('APPROVED_TECH', 'APPROVED_QA', 'APPROVED_FINAL');

alter table public.certificates
  alter column current_version type integer using nullif(current_version, '')::integer;
create unique index if not exists ux_certificates_no on public.certificates (certificate_no);

alter table public.certificate_versions
  alter column issued type timestamptz using nullif(issued, '')::timestamptz,
  add column if not exists verification_token_hash text,
  add column if not exists issue_signature_id uuid references public.electronic_signatures(id) on delete restrict,
  add column if not exists revoke_reason text,
  add column if not exists revoked_by uuid references public.users(id) on delete restrict,
  add column if not exists revoke_signature_id uuid references public.electronic_signatures(id) on delete restrict,
  add column if not exists deviation_id uuid references public.deviations(id) on delete restrict,
  add column if not exists capa_action_id uuid references public.capa_actions(id) on delete restrict;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_cv_revoke') then
    alter table public.certificate_versions add constraint ck_cv_revoke check (
      (revoked_at is null and revoke_reason is null and revoke_signature_id is null and revoked_by is null)
      or (revoked_at is not null and length(btrim(revoke_reason)) >= 15 and revoke_signature_id is not null and revoked_by is not null));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_cv_hashes') then
    alter table public.certificate_versions add constraint ck_cv_hashes check (
      (content_hash is null or content_hash ~ '^[0-9a-f]{64}$')
      and (verification_token_hash is null or verification_token_hash ~ '^[0-9a-f]{64}$'));
  end if;
end $$;
create unique index if not exists ux_cv_version on public.certificate_versions (certificate_id, version_no);
create unique index if not exists ux_cv_token on public.certificate_versions (verification_token_hash);

-- Append-only: e-signatures and review decisions (DEC-09, DEC-13, DEC-14).
drop trigger if exists trg_esig_append_only on public.electronic_signatures;
create trigger trg_esig_append_only before update or delete on public.electronic_signatures
  for each row execute function public.forbid_mutation();
drop trigger if exists trg_result_reviews_append_only on public.result_reviews;
create trigger trg_result_reviews_append_only before update or delete on public.result_reviews
  for each row execute function public.forbid_mutation();
-- Results: an update is never allowed (silent edit). Amendments insert a new version_no. Delete is not blocked here
-- because integrity_tests.sql removes its TEST-F1 fixtures (existing debt, GAP-W4-RESULT-FIXTURE-DELETE).
drop trigger if exists trg_test_results_no_update on public.test_results;
create trigger trg_test_results_no_update before update on public.test_results
  for each row execute function public.forbid_mutation();

-- Runtime controls for the M11/M12 functions. No grants, no policies: read only inside security definer functions.
create table if not exists public.wave4_controls (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
insert into public.wave4_controls (key, value) values ('require_mfa_aal2', 'false') on conflict (key) do nothing;
alter table public.wave4_controls enable row level security;

create sequence if not exists public.coa_certificate_seq;

-- DEC-67: no direct privilege on the M11/M12 tables for any app role.
revoke all on public.result_reviews, public.electronic_signatures, public.certificates,
  public.certificate_versions, public.wave4_controls from public, anon, authenticated;
revoke all on sequence public.coa_certificate_seq from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Internal helpers (no grant to app roles)
-- ---------------------------------------------------------------------------
-- Latest result per assignment, on the latest run, latest version per definition.
create or replace function public.wf4_latest_results(p_sample uuid)
returns setof public.test_results
language sql stable security definer set search_path = public as $$
  select r.* from public.test_results r
  join public.test_runs run on run.id = r.run_id
  join public.test_assignments ta on ta.id = run.assignment_id
  where ta.sample_id = p_sample
    and run.id = (select x.id from public.test_runs x where x.assignment_id = ta.id
                   order by coalesce(x.run_no, 0) desc, x.created_at desc limit 1)
    and coalesce(r.version_no, 1) = (select max(coalesce(r2.version_no, 1)) from public.test_results r2
                                      where r2.run_id = r.run_id and r2.test_definition_id = r.test_definition_id)
$$;

create or replace function public.wf4_sample_open_oos(p_sample uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.oos_cases o join public.quality_events q on q.id = o.quality_event_id
                  where q.sample_id = p_sample and coalesce(o.phase, '') <> 'Closed')
$$;

create or replace function public.wf4_assignments_incomplete(p_sample uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.test_assignments ta
                  where ta.sample_id = p_sample
                    and not exists (select 1 from public.test_runs run join public.test_results r on r.run_id = run.id
                                     where run.assignment_id = ta.id))
$$;

-- True when every latest result has a review row with the given decision.
create or replace function public.wf4_all_latest_have(p_sample uuid, p_decision text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.wf4_latest_results(p_sample))
     and not exists (select 1 from public.wf4_latest_results(p_sample) lr
                      where not exists (select 1 from public.result_reviews rv
                                         where rv.result_id = lr.id and rv.decision = p_decision))
$$;

create or replace function public.wf4_reauth_check(p_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_at is null or p_at > now() + interval '5 seconds' or p_at < now() - interval '5 minutes' then
    raise exception 'REAUTH_REQUIRED' using errcode = '42501';
  end if;
end $$;

-- Returns the session assurance level. Refuses aal1 when the user has a verified MFA factor or the control is on.
create or replace function public.wf4_aal(p_uid uuid)
returns text language plpgsql security definer set search_path = public, auth as $$
declare v text := coalesce(auth.jwt() ->> 'aal', 'aal1'); enrolled boolean; flag text;
begin
  select exists (select 1 from auth.mfa_factors f join public.users u on u.auth_user_id = f.user_id
                  where u.id = p_uid and f.status = 'verified') into enrolled;
  select c.value into flag from public.wave4_controls c where c.key = 'require_mfa_aal2';
  if (enrolled or coalesce(flag, 'false') = 'true') and v <> 'aal2' then
    raise exception 'MFA_REQUIRED' using errcode = '42501';
  end if;
  return v;
end $$;

-- Writes one e-signature. The hash covers the record, the fingerprint of its content, the signer, the meaning and the time.
create or replace function public.wf4_sign(p_record_type text, p_record_id text, p_fingerprint text,
                                           p_meaning text, p_reauth_at timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.current_app_user_id(); aal text; t timestamptz := now(); sid uuid; h text;
begin
  if uid is null then raise exception 'FORBIDDEN_ROLE' using errcode = '42501'; end if;
  if p_meaning is null or p_meaning not in ('Technical Review', 'Quality Approval', 'Final Approval', 'CoA Issue', 'CoA Revoke') then
    raise exception 'MEANING_INVALID' using errcode = 'P0001';
  end if;
  perform public.wf4_reauth_check(p_reauth_at);
  aal := public.wf4_aal(uid);
  h := encode(sha256(convert_to(concat_ws('|', p_record_type, p_record_id, coalesce(p_fingerprint, ''), uid::text, p_meaning,
        to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')), 'UTF8')), 'hex');
  insert into public.electronic_signatures (signer_id, meaning, record_type, record_id, signed_at, auth_event_id,
                                            record_hash, auth_aal, reauth_at, created_by, updated_by)
  values (uid, p_meaning, p_record_type, p_record_id, t, null, h, aal, p_reauth_at, uid, uid)
  returning id into sid;
  return sid;
end $$;

-- ---------------------------------------------------------------------------
-- 3. M11 workflow: request technical review, review decisions, amendment
-- ---------------------------------------------------------------------------
create or replace function public.wf_request_technical_review(
  p_sample_id uuid, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.samples; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['ANALYST', 'DEPT_MANAGER', 'TECH_REVIEWER']);
  select * into s from public.samples where id = p_sample_id;
  if not found then raise exception 'NOT_FOUND:sample' using errcode = 'P0002'; end if;
  if public.wf_has_role(array['ANALYST']) and not exists (
       select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.analyst_id = uid) then
    raise exception 'FORBIDDEN_SCOPE' using errcode = '42501';
  end if;
  if s.status not in ('Assigned', 'In_Testing', 'Reopened') then raise exception 'INVALID_STATE' using errcode = 'P0001'; end if;
  if public.wf4_sample_open_oos(s.id) then raise exception 'OOS_OPEN' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.wf4_latest_results(s.id)) or public.wf4_assignments_incomplete(s.id) then
    raise exception 'TESTS_INCOMPLETE' using errcode = 'P0001';
  end if;
  update public.samples set status = 'Under_Technical_Review', version = version + 1, updated_by = uid, updated_at = now()
   where id = s.id;
  perform public.wf_audit('SAMPLE_TECH_REVIEW_REQUESTED', 'samples:' || s.id, null,
    jsonb_build_object('from_status', s.status), p_correlation);
  return jsonb_build_object('ok', true, 'sample_id', s.id, 'sample_status', 'Under_Technical_Review');
end $$;

create or replace function public.wf_review_result(
  p_result_id uuid, p_review_type text, p_decision text, p_comments text, p_meaning text,
  p_reauth_at timestamptz, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.test_results; run public.test_runs; ta public.test_assignments; s public.samples;
  uid uuid := public.current_app_user_id(); roles text[]; need text; approving boolean;
  sig uuid; rid uuid; new_status text;
begin
  if p_review_type not in ('TECHNICAL', 'QA', 'FINAL') then raise exception 'INVALID_REVIEW_TYPE' using errcode = 'P0001'; end if;
  -- Roles: TECHNICAL = TECH_REVIEWER, QA = QA_OFFICER, FINAL = AUTH_APPROVER. SUPER_ADMIN, AUDITOR and derived roles are never listed (BR-11, DEC-58).
  roles := case p_review_type when 'TECHNICAL' then array['TECH_REVIEWER']
                              when 'QA' then array['QA_OFFICER'] else array['AUTH_APPROVER'] end;
  perform public.wf_require_role(roles);
  need := case p_review_type when 'TECHNICAL' then 'Technical Review' when 'QA' then 'Quality Approval' else 'Final Approval' end;
  if p_meaning is distinct from need then raise exception 'MEANING_MISMATCH' using errcode = 'P0001'; end if;
  if not ((p_review_type = 'TECHNICAL' and p_decision in ('APPROVED_TECH', 'RETURNED'))
       or (p_review_type = 'QA' and p_decision in ('APPROVED_QA', 'REJECTED_QA', 'RETURNED'))
       or (p_review_type = 'FINAL' and p_decision in ('APPROVED_FINAL', 'RETURNED'))) then
    raise exception 'INVALID_DECISION' using errcode = 'P0001';
  end if;
  select * into r from public.test_results where id = p_result_id;
  if not found then raise exception 'NOT_FOUND:result' using errcode = 'P0002'; end if;
  select * into run from public.test_runs where id = r.run_id;
  select * into ta from public.test_assignments where id = run.assignment_id;
  select * into s from public.samples where id = ta.sample_id;

  -- Separation of duties (AT-09, BR-11)
  if r.created_by = uid then raise exception 'SELF_REVIEW_FORBIDDEN' using errcode = '42501'; end if;
  if exists (select 1 from public.result_reviews rv where rv.result_id = r.id and rv.reviewer_id = uid) then
    raise exception 'SOD_PRIOR_REVIEWER' using errcode = '42501';
  end if;

  approving := p_decision like 'APPROVED%';
  -- AT-07 gate: no approval while an OOS case on the sample is open
  if approving and public.wf4_sample_open_oos(s.id) then raise exception 'OOS_OPEN' using errcode = 'P0001'; end if;

  if p_review_type = 'TECHNICAL' then
    if s.status <> 'Under_Technical_Review' then raise exception 'INVALID_STATE' using errcode = 'P0001'; end if;
  elsif p_review_type = 'QA' then
    if s.status <> 'Under_QA_Review' then raise exception 'INVALID_STATE' using errcode = 'P0001'; end if;
    if approving and not exists (select 1 from public.result_reviews where result_id = r.id and decision = 'APPROVED_TECH') then
      raise exception 'PRIOR_REVIEW_MISSING' using errcode = 'P0001';
    end if;
  else
    if s.status <> 'Under_QA_Review' then raise exception 'INVALID_STATE' using errcode = 'P0001'; end if;
    if approving and not exists (select 1 from public.result_reviews where result_id = r.id and decision = 'APPROVED_QA') then
      raise exception 'PRIOR_REVIEW_MISSING' using errcode = 'P0001';
    end if;
  end if;

  sig := public.wf4_sign('TEST_RESULT', r.id::text,
           concat_ws('|', r.id, coalesce(r.version_no, 1), r.value_numeric, r.result_display_value, p_decision),
           need, p_reauth_at);

  insert into public.result_reviews (result_id, reviewer_id, decision, comments, signed_at, review_type, result_version,
                                     signature_id, created_by, updated_by)
  values (r.id, uid, p_decision, nullif(btrim(coalesce(p_comments, '')), ''), now(), p_review_type,
          coalesce(r.version_no, 1), sig, uid, uid)
  returning id into rid;

  -- Sample state (the sample moves only when every latest result has the step)
  new_status := s.status;
  if p_decision in ('RETURNED', 'REJECTED_QA') then
    new_status := 'In_Testing';
  elsif p_review_type = 'TECHNICAL' and public.wf4_all_latest_have(s.id, 'APPROVED_TECH') then
    new_status := 'Under_QA_Review';
  elsif p_review_type = 'FINAL' and public.wf4_all_latest_have(s.id, 'APPROVED_FINAL') then
    new_status := 'Approved';
  end if;
  if new_status is distinct from s.status then
    update public.samples set status = new_status, version = version + 1, updated_by = uid, updated_at = now() where id = s.id;
  end if;

  perform public.wf_audit('REVIEW_RECORDED', 'result_reviews:' || rid, nullif(btrim(coalesce(p_comments, '')), ''),
    jsonb_build_object('result_id', r.id, 'review_type', p_review_type, 'decision', p_decision,
                       'sample_status', new_status, 'signature_id', sig), p_correlation);
  return jsonb_build_object('ok', true, 'review_id', rid, 'signature_id', sig, 'sample_status', new_status);
end $$;

-- AT-10: an approved result is locked. An amendment inserts version_no + 1 with a reason and a signature, and the earlier
-- row stays. The sample goes back to technical review, so the new version needs its own approvals.
create or replace function public.wf_amend_test_result(
  p_result_id uuid, p_value_numeric numeric, p_value_text text, p_reason text, p_reauth_at timestamptz,
  p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.test_results; run public.test_runs; ta public.test_assignments; s public.samples; d public.test_definitions;
  uid uuid := public.current_app_user_id(); uname text; vno integer; newid uuid; sig uuid;
  rounded numeric; disp text;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if length(btrim(coalesce(p_reason, ''))) < 15 then raise exception 'REASON_REQUIRED' using errcode = 'P0001'; end if;
  select * into r from public.test_results where id = p_result_id;
  if not found then raise exception 'NOT_FOUND:result' using errcode = 'P0002'; end if;
  select max(coalesce(version_no, 1)) into vno from public.test_results
   where run_id = r.run_id and test_definition_id = r.test_definition_id;
  if coalesce(r.version_no, 1) <> vno then raise exception 'NOT_LATEST' using errcode = 'P0001'; end if;
  select * into run from public.test_runs where id = r.run_id;
  select * into ta from public.test_assignments where id = run.assignment_id;
  select * into s from public.samples where id = ta.sample_id;
  select * into d from public.test_definitions where id = r.test_definition_id;
  if not exists (select 1 from public.result_reviews rv where rv.result_id = r.id and rv.decision like 'APPROVED%') then
    raise exception 'RESULT_NOT_APPROVED' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.certificates c join public.certificate_versions v on v.certificate_id = c.id
              where c.sample_id = s.id and v.revoked_at is null) then
    raise exception 'COA_ACTIVE_LOCK' using errcode = 'P0001';
  end if;
  if s.status not in ('Approved', 'CoA_Issued') then raise exception 'INVALID_STATE' using errcode = 'P0001'; end if;

  if p_value_numeric is not null then
    if d.rounding_rule is null or d.decimal_places is null then raise exception 'RULE_NOT_CONFIGURED' using errcode = 'P0001'; end if;
    rounded := public.w3_round(p_value_numeric, d.decimal_places, d.rounding_rule);
    disp := to_char(rounded, 'FM999999999999990' || case when d.decimal_places > 0 then '.' || repeat('0', d.decimal_places) else '' end);
  end if;
  select username into uname from public.users where id = uid;

  newid := gen_random_uuid();
  sig := public.wf4_sign('RESULT_AMENDMENT', newid::text,
           concat_ws('|', r.id, vno + 1, p_value_numeric, disp, btrim(p_reason)), 'Quality Approval', p_reauth_at);
  insert into public.test_results (id, run_id, parameter, value_numeric, value_text, qualifier, entered_by, version_no,
                                   test_definition_id, unit_id, result_display_value, rounding_applied, created_by, updated_by)
  values (newid, r.run_id, r.parameter, p_value_numeric, p_value_text, r.qualifier, uname, vno + 1,
          r.test_definition_id, r.unit_id, disp, d.rounding_rule, uid, uid);

  update public.samples set status = 'Under_Technical_Review', version = version + 1, updated_by = uid, updated_at = now()
   where id = s.id;
  perform public.wf_audit('RESULT_AMENDED', 'test_results:' || newid, btrim(p_reason),
    jsonb_build_object('original_result_id', r.id, 'version_no', vno + 1, 'display', disp, 'signature_id', sig), p_correlation);
  return jsonb_build_object('ok', true, 'new_result_id', newid, 'version_no', vno + 1, 'display', disp,
                            'signature_id', sig, 'sample_status', 'Under_Technical_Review');
end $$;

-- ---------------------------------------------------------------------------
-- 4. M12 CoA certificates: issue, revoke, verify, list (AT-11, AT-12)
-- ---------------------------------------------------------------------------
create or replace function public.wf_issue_coa_certificate(
  p_sample_id uuid, p_reauth_at timestamptz, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s public.samples; uid uuid := public.current_app_user_id(); cid uuid; vid uuid; cno text; sig uuid;
  payload text; chash text; tok text; thash text;
begin
  perform public.wf_require_role(array['AUTH_APPROVER']);
  select * into s from public.samples where id = p_sample_id;
  if not found then raise exception 'NOT_FOUND:sample' using errcode = 'P0002'; end if;
  if s.status <> 'Approved' then raise exception 'COA_NOT_ALLOWED_STATUS' using errcode = 'P0001'; end if;
  if public.wf4_sample_open_oos(s.id) then raise exception 'OOS_OPEN' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.wf4_latest_results(s.id)) or public.wf4_assignments_incomplete(s.id) then
    raise exception 'TESTS_INCOMPLETE' using errcode = 'P0001';
  end if;
  if not public.wf4_all_latest_have(s.id, 'APPROVED_FINAL') then raise exception 'RESULTS_NOT_APPROVED' using errcode = 'P0001'; end if;
  if exists (select 1 from public.certificates c join public.certificate_versions v on v.certificate_id = c.id
              where c.sample_id = s.id and v.revoked_at is null) then
    raise exception 'COA_ALREADY_ISSUED' using errcode = 'P0001';
  end if;

  cno := 'CoA-' || to_char(now() at time zone 'UTC', 'YYYY') || '-' || lpad(nextval('public.coa_certificate_seq')::text, 6, '0');
  select string_agg(concat_ws(':', lr.id, lr.parameter, lr.value_numeric, lr.result_display_value, coalesce(lr.version_no, 1)),
                    ';' order by lr.id)
    into payload from public.wf4_latest_results(s.id) lr;
  chash := encode(sha256(convert_to(concat_ws('|', cno, s.id, s.sample_no, '1', payload), 'UTF8')), 'hex');
  -- Token: 256 random bits from the server RNG. Only its SHA-256 is stored. The plain token is returned once.
  tok := rtrim(translate(replace(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), E'\n', ''), '+/', '-_'), '=');
  thash := encode(sha256(convert_to(tok, 'UTF8')), 'hex');

  insert into public.certificates (certificate_no, sample_id, status, current_version, created_by, updated_by)
  values (cno, s.id, 'Active', 1, uid, uid) returning id into cid;
  sig := public.wf4_sign('COA_VERSION', cno || '#1', chash, 'CoA Issue', p_reauth_at);
  insert into public.certificate_versions (certificate_id, version_no, version, issued, content_hash, file_id,
                                           verification_token_hash, issue_signature_id, created_by, updated_by)
  values (cid, 1, 1, now(), chash, null, thash, sig, uid, uid) returning id into vid;

  update public.samples set status = 'CoA_Issued', version = version + 1, updated_by = uid, updated_at = now() where id = s.id;
  perform public.wf_audit('COA_ISSUED', 'certificates:' || cid, null,
    jsonb_build_object('certificate_no', cno, 'version_no', 1, 'content_hash', chash, 'signature_id', sig), p_correlation);
  return jsonb_build_object('ok', true, 'certificate_id', cid, 'version_id', vid, 'certificate_no', cno,
                            'version_no', 1, 'content_hash', chash, 'signature_id', sig,
                            'verification_token', tok, 'token_note', 'shown once; only its SHA-256 is stored');
end $$;

create or replace function public.wf_revoke_coa_certificate(
  p_version_id uuid, p_reason text, p_reauth_at timestamptz, p_deviation_id uuid default null,
  p_capa_action_id uuid default null, p_correlation uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.certificate_versions; uid uuid := public.current_app_user_id(); sig uuid;
begin
  perform public.wf_require_role(array['AUTH_APPROVER']);
  if length(btrim(coalesce(p_reason, ''))) < 15 then raise exception 'REASON_REQUIRED' using errcode = 'P0001'; end if;
  select * into v from public.certificate_versions where id = p_version_id;
  if not found then raise exception 'NOT_FOUND:version' using errcode = 'P0002'; end if;
  if v.revoked_at is not null then raise exception 'ALREADY_REVOKED' using errcode = 'P0001'; end if;
  sig := public.wf4_sign('COA_REVOKE', v.id::text, concat_ws('|', btrim(p_reason), v.content_hash), 'CoA Revoke', p_reauth_at);
  update public.certificate_versions
     set revoked_at = now(), revoked_by = uid, revoke_reason = btrim(p_reason), revoke_signature_id = sig,
         deviation_id = p_deviation_id, capa_action_id = p_capa_action_id,
         updated_by = uid, updated_at = now(), version = version + 1
   where id = v.id;
  update public.certificates set status = 'Revoked', updated_by = uid, updated_at = now(), version = version + 1
   where id = v.certificate_id and current_version = v.version_no;
  perform public.wf_audit('COA_REVOKED', 'certificate_versions:' || v.id, btrim(p_reason),
    jsonb_build_object('certificate_id', v.certificate_id, 'signature_id', sig), p_correlation);
  return jsonb_build_object('ok', true, 'version_id', v.id, 'revoked_at', now(), 'signature_id', sig);
end $$;

-- Public verification. Output: status, certificate number, version, dates, short hash prefix. No sample, no name, no reason.
create or replace function public.wf_verify_coa_certificate(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then
    return jsonb_build_object('status', 'Not Found', 'verified_at', now());
  end if;
  select c.certificate_no, cv.version_no, cv.issued, cv.revoked_at, cv.content_hash into v
    from public.certificate_versions cv join public.certificates c on c.id = cv.certificate_id
   where cv.verification_token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found then return jsonb_build_object('status', 'Not Found', 'verified_at', now()); end if;
  return jsonb_build_object('status', case when v.revoked_at is null then 'Valid' else 'Revoked' end,
    'certificate_no', v.certificate_no, 'version_no', v.version_no, 'issued_at', v.issued,
    'revoked_at', v.revoked_at, 'content_hash_prefix', left(v.content_hash, 12), 'verified_at', now());
end $$;

create or replace function public.wf_list_coa_certificates(p_sample_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['AUTH_APPROVER', 'QA_OFFICER', 'LAB_DIRECTOR', 'DEPT_MANAGER', 'AUDITOR', 'RECEPTION_OFFICER']);
  return (select coalesce(jsonb_agg(q.x order by q.x ->> 'certificate_no'), '[]'::jsonb) from (
    select jsonb_build_object('certificate_id', c.id, 'certificate_no', c.certificate_no, 'sample_id', c.sample_id,
             'status', c.status,
             'versions', (select coalesce(jsonb_agg(jsonb_build_object('version_id', v.id, 'version_no', v.version_no,
                             'issued_at', v.issued, 'revoked_at', v.revoked_at, 'content_hash_prefix', left(v.content_hash, 12))
                             order by v.version_no), '[]'::jsonb)
                            from public.certificate_versions v where v.certificate_id = c.id)) as x
      from public.certificates c
     where p_sample_id is null or c.sample_id = p_sample_id) q);
end $$;

create or replace function public.wf_get_coa_certificate(p_certificate_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  -- Role check happens inside wf_list_coa_certificates.
  select e into out from jsonb_array_elements(public.wf_list_coa_certificates(null)) e
   where (e ->> 'certificate_id') = p_certificate_id::text limit 1;
  if out is null then raise exception 'NOT_FOUND:certificate' using errcode = 'P0002'; end if;
  return out;
end $$;

-- Exec dashboard counts (replaces a direct read of certificates; DEC-67). Counts only.
create or replace function public.wf_coa_status_counts()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['LAB_DIRECTOR', 'QA_OFFICER', 'AUTH_APPROVER', 'AUDITOR', 'DEPT_MANAGER']);
  return (select jsonb_build_object(
            'total', (select count(*) from public.certificates),
            'by_status', coalesce(jsonb_object_agg(x.status, x.n), '{}'::jsonb))
          from (select c.status, count(*) n from public.certificates c group by c.status) x);
end $$;

-- ---------------------------------------------------------------------------
-- 5. M14 report reads (role scope; ANALYST has no report access; counts and raw rows only, PROVISIONAL, STD-21 header in UI)
-- ---------------------------------------------------------------------------
create or replace function public.wf_report_sample_intake()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'SAMPLE_INTAKE', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('day', x.d, 'count', x.n) order by x.d), '[]'::jsonb)
      from (select (created_at at time zone 'UTC')::date as d, count(*) n from public.samples
             where created_at >= now() - interval '30 days' group by 1) x));
end $$;

create or replace function public.wf_report_sample_status()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'SAMPLE_STATUS', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('status', x.status, 'count', x.n) order by x.status), '[]'::jsonb)
      from (select coalesce(status, 'none') as status, count(*) n from public.samples group by 1) x));
end $$;

create or replace function public.wf_report_tat()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR']);
  -- No approved TAT formula (DEC-36). Shows the raw age of open samples; no SLA rate.
  return jsonb_build_object('report', 'TAT', 'provisional', true, 'note', 'No approved TAT formula (DEC-36); raw ages only', 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('status', x.status, 'count', x.n, 'avg_age_hours', x.h) order by x.status), '[]'::jsonb)
      from (select status, count(*) n, round(avg(extract(epoch from (now() - created_at)) / 3600)::numeric, 1) h
              from public.samples where status not in ('Archived', 'Rejected', 'Cancelled') group by status) x));
end $$;

create or replace function public.wf_report_oos()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'LAB_DIRECTOR', 'AUTH_APPROVER', 'AUDITOR', 'DEPT_MANAGER']);
  return jsonb_build_object('report', 'OOS_OOT', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('phase', x.phase, 'count', x.n) order by x.phase), '[]'::jsonb)
      from (select coalesce(phase, 'none') as phase, count(*) n from public.oos_cases group by 1) x));
end $$;

create or replace function public.wf_report_qc()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'TECH_REVIEWER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'QC', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('outcome', x.outcome, 'count', x.n) order by x.outcome), '[]'::jsonb)
      from (select coalesce(outcome, 'none') as outcome, count(*) n from public.qc_runs group by 1) x));
end $$;

-- Per-analyst productivity is not shown to DEPT_MANAGER (no department scope in the DB yet; GAP-W4-REPORT-DEPT-SCOPE).
create or replace function public.wf_report_productivity()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['LAB_DIRECTOR', 'QA_OFFICER', 'AUDITOR']);
  return jsonb_build_object('report', 'ANALYST_PRODUCTIVITY', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('analyst', x.who, 'results_entered', x.n) order by x.who), '[]'::jsonb)
      from (select coalesce(entered_by, 'unknown') as who, count(*) n from public.test_results group by 1) x));
end $$;

create or replace function public.wf_report_instrument_utilization()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'INSTRUMENT_UTILIZATION', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('status', x.status, 'count', x.n) order by x.status), '[]'::jsonb)
      from (select coalesce(status, 'none') as status, count(*) n from public.instruments group by 1) x));
end $$;

create or replace function public.wf_report_reagent_consumption()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'REAGENT_CONSUMPTION', 'provisional', true, 'note', 'Quantities are not unit-normalised', 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('type', x.type, 'transactions', x.n, 'quantity_sum', x.q) order by x.type), '[]'::jsonb)
      from (select coalesce(type, 'none') as type, count(*) n, sum(quantity) q from public.inventory_transactions group by 1) x));
end $$;

create or replace function public.wf_report_stability()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'STABILITY', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('status', x.status, 'count', x.n) order by x.status), '[]'::jsonb)
      from (select coalesce(status, 'none') as status, count(*) n from public.stability_studies group by 1) x));
end $$;

create or replace function public.wf_report_coa()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['AUTH_APPROVER', 'QA_OFFICER', 'RECEPTION_OFFICER', 'DEPT_MANAGER', 'LAB_DIRECTOR', 'AUDITOR']);
  return jsonb_build_object('report', 'COA', 'provisional', true, 'rows', (
    select coalesce(jsonb_agg(jsonb_build_object('status', x.status, 'count', x.n) order by x.status), '[]'::jsonb)
      from (select coalesce(status, 'none') as status, count(*) n from public.certificates group by 1) x));
end $$;

-- ---------------------------------------------------------------------------
-- 6. Grants (DEC-67: EXECUTE for authenticated only; verify is also open to anon, and nothing else is)
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select unnest(array[
      'wf4_latest_results(uuid)', 'wf4_sample_open_oos(uuid)', 'wf4_assignments_incomplete(uuid)',
      'wf4_all_latest_have(uuid,text)', 'wf4_reauth_check(timestamp with time zone)', 'wf4_aal(uuid)',
      'wf4_sign(text,text,text,text,timestamp with time zone)']) loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  for f in select unnest(array[
      'wf_request_technical_review(uuid,uuid)', 'wf_review_result(uuid,text,text,text,text,timestamp with time zone,uuid)',
      'wf_amend_test_result(uuid,numeric,text,text,timestamp with time zone,uuid)',
      'wf_issue_coa_certificate(uuid,timestamp with time zone,uuid)',
      'wf_revoke_coa_certificate(uuid,text,timestamp with time zone,uuid,uuid,uuid)',
      'wf_list_coa_certificates(uuid)', 'wf_get_coa_certificate(uuid)', 'wf_coa_status_counts()',
      'wf_report_sample_intake()', 'wf_report_sample_status()', 'wf_report_tat()', 'wf_report_oos()', 'wf_report_qc()',
      'wf_report_productivity()', 'wf_report_instrument_utilization()', 'wf_report_reagent_consumption()',
      'wf_report_stability()', 'wf_report_coa()']) loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.wf_verify_coa_certificate(text) from public;
  grant execute on function public.wf_verify_coa_certificate(text) to anon, authenticated;
end $$;
