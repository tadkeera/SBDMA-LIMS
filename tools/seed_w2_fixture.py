"""Idempotent Wave 2 OQ fixture (Station 2A, DEC-68). Every record is tagged SIMULATED.

What it creates, using the app's own RPCs wherever one exists (so the fixture exercises the real gates):
  - one SIMULATED sample, received and taken to Registered (intake -> accept -> register)
  - a SIMULATED batch (acceptance needs a batch that is not expired)
  - SIMULATED test method and specification versions (no authoring RPC exists before Station 2B/2C)
  - two SIMULATED instruments: SIM-W2-OK-01 (calibration valid) and SIM-W2-EXP-01 (calibration expired)
  - calibration certificates uploaded to the sbdma-files bucket, then registered and recorded
  - analyst competency, method authorization (requested by TRAINING_COORDINATOR, approved by DEPT_MANAGER)
    and instrument authorizations
  - one assignment of the SIMULATED sample to demo.analyst (DEPT_MANAGER, wf_assign_test)

Re-running changes nothing: every step checks whether it already exists.
Usage: source /home/user/work/load_tokens.sh; python3 tools/seed_w2_fixture.py
The service-role key is read from /home/user/work/supabase_keys.env in-process and never printed.
"""
import hashlib, json, os, sys, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sb_query import run

KEYS = "/home/user/work/supabase_keys.env"
CERTS = {
    "OK": ("SIM-W2-OK-01", "evidence/calibration_cert/SIM-W2-OK-01.pdf"),
    "EXP": ("SIM-W2-EXP-01", "evidence/calibration_cert/SIM-W2-EXP-01.pdf"),
}


def read_env(path):
    env = {}
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"')
    return env


def cert_bytes(label):
    # Synthetic certificate placeholder (SIMULATED). Real certificates are uploaded through the app.
    return (f"%PDF-1.4\n% SIMULATED calibration certificate {label} (OQ-W2 fixture)\n%%EOF\n").encode()


def upload(env, key, data):
    url = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + f"/storage/v1/object/sbdma-files/{key}"
    req = urllib.request.Request(url, data=data, method="POST", headers={
        "Authorization": "Bearer " + env["SUPABASE_SERVICE_ROLE_KEY"],
        "apikey": env["SUPABASE_SERVICE_ROLE_KEY"],
        "Content-Type": "application/pdf", "x-upsert": "true"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status
    except urllib.error.HTTPError as e:
        if e.code == 409:  # already exists
            return 409
        raise


def build_sql(hashes):
    h_ok, h_exp = hashes["OK"], hashes["EXP"]
    return f"""
do $fx$
declare
  as_user text; v_req uuid; v_sample uuid; v_ver integer; v_batch uuid; v_product uuid; v_loc uuid; v_dept uuid;
  v_requester uuid; v_test uuid; v_mv1 uuid; v_mv2 uuid; v_sv1 uuid; v_spec uuid; v_analyst uuid;
  v_ok uuid; v_exp uuid; v_doc_ok uuid; v_doc_exp uuid; v_res jsonb; v_auth uuid; v_rver integer; v_mid uuid;
  v_tc uuid; v_dm uuid; v_io uuid; v_ra uuid; v_corr uuid := gen_random_uuid();
  v_sid_stat text;
begin
  -- helper pattern: impersonate an app user for RPC calls
  -- (each block sets claims, then runs under the authenticated role)
  select id into v_product from products where code = 'DEMO-PRD-01';
  select id into v_loc from locations where code = 'OQ-W1-LOC-01';
  select id into v_dept from departments where code = 'DEMO-QC';
  select id into v_test from test_definitions where code = 'DEMO-TST-ASSAY';
  select u.id into v_analyst from users u where u.username = 'demo.analyst';
  select u.id into v_tc from users u where u.username = 'test.training-coordinator';
  select u.id into v_dm from users u where u.username = 'test.dept-manager';
  select u.id into v_io from users u where u.username = 'test.instrument-officer';
  select u.id into v_ra from users u where u.username = 'test.reception';
  if v_product is null or v_loc is null or v_dept is null or v_test is null or v_analyst is null
     or v_tc is null or v_dm is null or v_io is null or v_ra is null then
    raise exception 'FIXTURE_PREREQ_MISSING';
  end if;

  -- 1. SIMULATED batch (acceptance needs a non-expired batch)
  if not exists (select 1 from batches where batch_no = 'SIM-W2-B01') then
    insert into batches (product_id, batch_no, mfg_date, expiry_date)
    values (v_product, 'SIM-W2-B01', current_date - 60, current_date + 365);
  end if;
  select id into v_batch from batches where batch_no = 'SIM-W2-B01';

  -- 2. SIMULATED sample through intake -> accept -> register (real RPCs, as the reception officer)
  select id into v_sample from samples s
    where s.request_id in (select id from test_requests where reason = 'SIMULATED OQ-W2 fixture') limit 1;
  if v_sample is null then
    select id into v_requester from requesters order by code limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_ra)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_create_request(v_requester, 'SIMULATED OQ-W2 fixture', v_corr);
    reset role;
    v_req := (v_res->>'request_id')::uuid;
    select version into v_rver from test_requests where id = v_req;
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_ra)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    perform wf_submit_request(v_req, v_rver, v_corr);
    perform wf_receive_sample(v_req, 'SIMULATED-Finished', v_product, v_batch, 10, 'mg', 'Seal_Intact',
                              v_loc, null, 'SIMULATED OQ-W2 fixture', v_corr);
    reset role;
    select id into v_sample from samples where request_id = v_req;
    foreach v_sid_stat in array array['Under_Accession', 'Accepted', 'Registered'] loop
      select version into v_ver from samples where id = v_sample;
      perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_ra)::text, 'role', 'authenticated')::text, true);
      set role authenticated;
      perform wf_set_sample_status(v_sample, v_ver, v_sid_stat, 'SIMULATED OQ-W2 fixture', v_corr);
      reset role;
    end loop;
  end if;

  -- 3. SIMULATED method and specification versions (no authoring RPC before Station 2B/2C)
  if not exists (select 1 from test_methods where method_code = 'SIM-W2-M1') then
    insert into test_methods (test_id, method_code) values (v_test, 'SIM-W2-M1');
  end if;
  select id into v_mid from test_methods where method_code = 'SIM-W2-M1';
  if not exists (select 1 from method_versions where version_label = 'SIM-W2-v1') then
    insert into method_versions (method_id, version_label, effective_from, effective_to, approval_status)
    values (v_mid, 'SIM-W2-v1', current_date - 30, null, 'Effective');
  end if;
  if not exists (select 1 from method_versions where version_label = 'SIM-W2-v2-DRAFT') then
    insert into method_versions (method_id, version_label, effective_from, effective_to, approval_status)
    values (v_mid, 'SIM-W2-v2-DRAFT', null, null, 'Draft');
  end if;
  select id into v_mv1 from method_versions where version_label = 'SIM-W2-v1';
  if not exists (select 1 from specifications where code = 'SIM-W2-SPEC') then
    insert into specifications (code, source_standard, scope) values ('SIM-W2-SPEC', 'SIMULATED', 'SIMULATED OQ-W2 fixture');
  end if;
  select id into v_spec from specifications where code = 'SIM-W2-SPEC';
  if not exists (select 1 from specification_versions where version_label = 'SIM-W2-v1') then
    insert into specification_versions (specification_id, version_label, effective_from, approved_by)
    values (v_spec, 'SIM-W2-v1', current_date - 30, 'SIMULATED-QA');
  end if;
  if not exists (select 1 from specification_versions where version_label = 'SIM-W2-v2-DRAFT') then
    insert into specification_versions (specification_id, version_label, approved_by)
    values (v_spec, 'SIM-W2-v2-DRAFT', null);
  end if;
  select id into v_sv1 from specification_versions where version_label = 'SIM-W2-v1';

  -- 4. SIMULATED instruments and calibrations (certificate registered as evidence first)
  if not exists (select 1 from instruments where asset_code = 'SIM-W2-OK-01') then
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    perform wf_create_instrument('SIM-W2-OK-01', 'SIMULATED', 'SIM-W2-OK-01', v_dept, v_corr);
    perform wf_create_instrument('SIM-W2-EXP-01', 'SIMULATED', 'SIM-W2-EXP-01', v_dept, v_corr);
    v_doc_ok := wf_register_evidence('CALIBRATION_CERT', 'SIMULATED calibration certificate OK',
                  'evidence/calibration_cert/SIM-W2-OK-01.pdf', '{h_ok}', v_corr);
    v_doc_exp := wf_register_evidence('CALIBRATION_CERT', 'SIMULATED calibration certificate EXP',
                  'evidence/calibration_cert/SIM-W2-EXP-01.pdf', '{h_exp}', v_corr);
    select id into v_ok from instruments where asset_code = 'SIM-W2-OK-01';
    select id into v_exp from instruments where asset_code = 'SIM-W2-EXP-01';
    v_res := wf_record_calibration(v_ok, now() - interval '30 days', now() + interval '335 days', 'PASS', v_doc_ok, v_corr);
    v_res := wf_record_calibration(v_exp, now() - interval '400 days', now() - interval '35 days', 'PASS', v_doc_exp, v_corr);
    reset role;
  end if;
  select id into v_ok from instruments where asset_code = 'SIM-W2-OK-01';
  select id into v_exp from instruments where asset_code = 'SIM-W2-EXP-01';

  -- 5. Competency (TRAINING_COORDINATOR assesses demo.analyst; assessor is not the assessed user)
  if not exists (select 1 from competency_assessments where user_id = v_analyst and outcome = 'COMPETENT') then
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_tc)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_record_competency(v_analyst, 'PRACTICAL', 'COMPETENT', current_date + 365, null, null, v_corr);
    reset role;
  end if;

  -- 6. Method authorization: requested by TRAINING_COORDINATOR, approved by DEPT_MANAGER (four-eyes)
  if not exists (select 1 from method_authorizations where user_id = v_analyst and method_version_id = v_mv1) then
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_tc)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_request_method_auth(v_analyst, v_mv1, current_date - 1, current_date + 365, v_corr);
    reset role;
    v_auth := (v_res->>'authorization_id')::uuid;
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_decide_method_auth(v_auth, 'APPROVE', 'SIMULATED OQ-W2 fixture', v_corr);
    reset role;
  end if;

  -- 7. Instrument authorizations (granted by INSTRUMENT_OFFICER, not the analyst)
  if not exists (select 1 from instrument_authorizations where user_id = v_analyst and instrument_id = v_ok) then
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_io)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_grant_instrument_auth(v_analyst, v_ok, current_date - 1, current_date + 365, v_corr);
    v_res := wf_grant_instrument_auth(v_analyst, v_exp, current_date - 1, current_date + 365, v_corr);
    reset role;
  end if;

  -- 8. Assignment of the SIMULATED sample (DEPT_MANAGER, AT-03 positive path)
  if not exists (select 1 from test_assignments where sample_id = v_sample and test_id = v_test) then
    select version into v_ver from samples where id = v_sample;
    perform set_config('request.jwt.claims', json_build_object('sub', (select auth_user_id from users where id = v_dm)::text, 'role', 'authenticated')::text, true);
    set role authenticated;
    v_res := wf_assign_test(v_sample, v_ver, v_test, v_mv1, v_sv1, v_analyst, v_ok, v_corr);
    reset role;
    if not coalesce((v_res->>'ok')::boolean, false) then
      raise exception 'FIXTURE_ASSIGN_REFUSED:%', v_res->>'code';
    end if;
  end if;
end
$fx$;
"""


def main():
    env = read_env(KEYS)
    hashes = {}
    for label, (_, key) in CERTS.items():
        data = cert_bytes(label)
        hashes[label] = hashlib.sha256(data).hexdigest()
        st = upload(env, key, data)
        print(f"storage {key}: {'uploaded' if st == 200 else 'already present'}")
    code, body = run(build_sql(hashes))
    print("HTTP", code)
    if code >= 300:
        print(body[:1500])
        sys.exit(1)
    code, body = run("""select s.sample_no, s.status,
        (select count(*) from test_assignments ta where ta.sample_id = s.id) assignments,
        (select string_agg(i.asset_code||'='||i.status, ', ') from instruments i where i.asset_code like 'SIM-W2-%') instruments
      from samples s where s.request_id in (select id from test_requests where reason = 'SIMULATED OQ-W2 fixture');""")
    print(body[:800])


if __name__ == "__main__":
    main()
