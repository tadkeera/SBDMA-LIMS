// OQ API-layer checks (SBDMA-LIMS-VAL-OQ-001). Node 18+, no dependencies.
// Demo checks call the Supabase REST layer (PostgREST) directly. Wave 1 checks call the app routes under /api/v1 at APP_BASE_URL.
// Every request is read-only, or a refusal/validation call that writes nothing.
// Wave 1 happy-path writes (AT-01, 02, 30, 31, 32, including 409 and SHA-256 upload) are NOT run here.
// Wave 2 (Station 2B): refusal calls that only write an audit row, and the positive evidence uploads, run only with
// RUN_MUTATING_OQ=1. Their rows are tagged SIMULATED with the run prefix OQ-W2-<YYYYMMDD-HHMM>. Run IDs go in the output. They are
// gated Playwright tests in tests/e2e/oq/01-samples-and-custody.spec.ts, run only with RUN_MUTATING_OQ=1 (Station 1C).
// Output: tests/evidence/oq-latest/api-results.json for gated runs; tests/evidence/oq-ungated/api-results.json for ungated runs.
// Override with --out=<file> (a separate output path for ungated runs). No tokens, no keys in output.
// Requires env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY; DEMO_CREDENTIALS_FILE (default below).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CREDS = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const here = path.dirname(fileURLToPath(import.meta.url));
// Output path. The gated run (RUN_MUTATING_OQ=1) writes the protected evidence folder oq-latest. An ungated run
// writes to its own folder oq-ungated, so it can never overwrite the gated evidence. Both can be overridden with
// --out=<file> (argument) or OQ_OUTPUT=<file> (env). An ungated run that targets oq-latest is refused.
const EVIDENCE_DIR = path.join(here, "..", "..", "tests", "evidence");
const GATED_RUN = process.env.RUN_MUTATING_OQ === "1";
const outArg = process.argv.find((a) => a.startsWith("--out="))?.slice("--out=".length);
const OUT = path.resolve(outArg ?? process.env.OQ_OUTPUT ?? path.join(EVIDENCE_DIR, GATED_RUN ? "oq-latest" : "oq-ungated", "api-results.json"));
if (!GATED_RUN && OUT.startsWith(path.join(EVIDENCE_DIR, "oq-latest") + path.sep)) {
  console.error("refused: an ungated run cannot write to tests/evidence/oq-latest (gated evidence). Use --out=<file>."); process.exit(2);
}
if (!SUPA || !ANON) { console.error("missing NEXT_PUBLIC_SUPABASE_URL / ANON_KEY"); process.exit(2); }

const results = [];
function rec(at, id, status, desc, detail = "") {
  results.push({ at, id, status, desc, detail });
  console.log(`${status} ${at} ${id} ${desc}${detail ? " - " + detail : ""}`);
}

const TEST_CREDS = process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt";
function credsFor(email) {
  for (const file of [CREDS, TEST_CREDS]) {
    if (!fs.existsSync(file)) continue;
    const line = fs.readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(email + " / "));
    if (line) return line.slice(email.length + 3).split("   (")[0];
  }
  return null;
}
async function signIn(email) {
  const pw = credsFor(email);
  if (!pw) return null;
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  if (!r.ok) return null;
  return (await r.json()).access_token;
}
async function rest(token, method, table, query = "", body) {
  const r = await fetch(`${SUPA}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: ANON, Authorization: `Bearer ${token ?? ANON}`,
      "Content-Type": "application/json", Prefer: "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* non-JSON error body */ }
  return { status: r.status, json, text };
}
const denied = (r) => r.status === 401 || r.status === 403;
const emptyRead = (r) => r.status === 200 && Array.isArray(r.json) && r.json.length === 0;

const admin = await signIn("demo.admin@example.com");
const analyst = await signIn("demo.analyst@example.com");
const qa = await signIn("demo.qa@example.com");

// AT-01 (partial): the synthetic sample is visible to an authorised user and hidden from anon.
{
  const a = await rest(admin, "GET", "samples", "?select=sample_no&sample_no=eq.DEMO-S-0001");
  const anon = await rest(null, "GET", "samples", "?select=sample_no&sample_no=eq.DEMO-S-0001");
  const visible = a.status === 200 && Array.isArray(a.json) && a.json.length === 1;
  const hidden = denied(anon) || emptyRead(anon);
  rec("AT-01", "API-AT01-a", visible && hidden ? "PASS" : "FAIL",
    "synthetic sample visible to SUPER_ADMIN, hidden from anon",
    `admin=${a.status}/${a.json?.length ?? "?"} anon=${anon.status}`);
}

// AT-13: anon and under-privileged users cannot read protected tables.
for (const [t, q] of [["test_results", "?select=id"], ["custody_events", "?select=id"], ["audit_events", "?select=id"], ["system_settings", "?select=setting_key"]]) {
  const anon = await rest(null, "GET", t, q);
  rec("AT-13", `API-anon-${t}`, denied(anon) || emptyRead(anon) ? "PASS" : "FAIL",
    `anon read of ${t} is refused or empty`, `status=${anon.status}`);
}
if (analyst) {
  const s = await rest(analyst, "GET", "system_settings", "?select=setting_key");
  rec("AT-13", "API-analyst-system_settings", denied(s) || emptyRead(s) ? "PASS" : "FAIL",
    "ANALYST cannot read system_settings", `status=${s.status}`);
  const au = await rest(analyst, "GET", "audit_events", "?select=id&limit=1");
  rec("AT-33", "API-analyst-audit_events", denied(au) || emptyRead(au) ? "PASS" : "FAIL",
    "ANALYST cannot read audit_events (rows returned must be 0)", `status=${au.status} rows=${Array.isArray(au.json) ? au.json.length : "n/a"}`);
} else {
  rec("AT-13", "API-analyst-system_settings", "SKIPPED", "ANALYST sign-in", "NO_TEST_ACCOUNT or sign-in failed");
}

// AT-33: write attempts by a non-admin role against a regulated table, aimed at zero rows (safe).
if (analyst) {
  const w = await rest(analyst, "PATCH", "system_settings", "?setting_key=eq.__OQ_NO_SUCH_KEY__", { description: "OQ probe" });
  rec("AT-33", "API-analyst-write-system_settings", denied(w) ? "PASS" : "FAIL",
    "ANALYST write to system_settings refused (filter matches no rows)", `status=${w.status}`);
} else {
  rec("AT-33", "API-analyst-write-system_settings", "SKIPPED", "ANALYST sign-in", "NO_TEST_ACCOUNT");
}
if (qa) {
  const w = await rest(qa, "PATCH", "custody_events", "?id=eq.00000000-0000-0000-0000-000000000000", { event_type: "OQ-PROBE" });
  rec("AT-31", "API-qa-write-custody_events", denied(w) || emptyRead(w) ? "PASS" : "FAIL",
    "QA write to custody_events matches nothing and is refused or empty (append-only also covered by DB check)", `status=${w.status}`);
} else {
  rec("AT-31", "API-qa-write-custody_events", "SKIPPED", "QA sign-in", "NO_TEST_ACCOUNT");
}

// ---- Wave 1 (Station 1B): /api/v1 routes over HTTP ---------------------------------------------------------------
// Calls the Next.js routes at APP_BASE_URL. Checks refusals, validation, reads and correlation ids. It creates no rows.
// Happy-path writes are covered by the live database suite (run_wave1_db_tests, T-DB-30..51).
const APP = process.env.APP_BASE_URL ?? "http://localhost:3000";
const RECEPTION_TEST = "reception.test@sbdma-lims.invalid";
const NIL = "00000000-0000-4000-8000-000000000000";

async function api(method, route, { token, body, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (raw !== undefined) { payload = raw; h["Content-Type"] = "application/json"; }
  else if (body !== undefined) { payload = JSON.stringify(body); h["Content-Type"] = "application/json"; }
  const r = await fetch(`${APP}${route}`, { method, headers: h, body: payload });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* non-JSON */ }
  return { status: r.status, json, headers: r.headers };
}
const errCode = (r) => r.json?.error?.code ?? null;
function check(at, id, desc, cond, detail) { rec(at, id, cond ? "PASS" : "FAIL", desc, detail); }

const reception = await signIn(RECEPTION_TEST);
const sampleRows = await rest(admin, "GET", "samples", "?select=id,version&sample_no=eq.DEMO-S-0001");
const demoSampleId = sampleRows.json?.[0]?.id ?? null;
const demoSampleVersion = sampleRows.json?.[0]?.version ?? null;

// Reachability first. If the app is not running, the Wave 1 checks FAIL (never silently skipped).
let reachable = true;
try { await fetch(`${APP}/api/v1/samples/${NIL}`); } catch (e) { reachable = false; rec("AT-13", "W1-app", "FAIL", "app not reachable", String(e.message)); }

if (reachable) {
  // AT-13: no session, no write, no data.
  {
    const r = await api("POST", "/api/v1/requests", { body: { requester_id: NIL } });
    check("AT-13", "W1-anon-write", "anonymous POST /requests refused (401)", r.status === 401 && errCode(r) === "UNAUTHENTICATED", `status=${r.status}`);
    const g = await api("GET", `/api/v1/samples/${demoSampleId ?? NIL}`);
    check("AT-13", "W1-anon-read", "anonymous GET sample refused (401)", g.status === 401, `status=${g.status}`);
  }
  // AT-33 / AT-13: a role outside the gate is refused by the database, with a named code.
  if (analyst) {
    const r = await api("POST", `/api/v1/requests/${NIL}/receive`, { token: analyst, body: validReceive() });
    check("AT-33", "W1-analyst-receive", "ANALYST refused receiving (403 FORBIDDEN_ROLE)", r.status === 403 && errCode(r) === "FORBIDDEN_ROLE", `status=${r.status} code=${errCode(r)}`);
    const sv = demoSampleVersion ?? 1;
    const s = await api("POST", `/api/v1/samples/${demoSampleId ?? NIL}/status`, { token: analyst, body: { expected_version: sv, to: "Accepted" } });
    check("AT-33", "W1-analyst-accession", "ANALYST refused accession (403 FORBIDDEN_ROLE)", s.status === 403 && errCode(s) === "FORBIDDEN_ROLE", `status=${s.status} code=${errCode(s)}`);
    const e = await uploadEvidence(analyst, demoSampleId ?? NIL);
    check("AT-33", "W1-analyst-evidence", "ANALYST refused evidence upload (403)", e.status === 403, `status=${e.status} code=${errCode(e)}`);
  } else rec("AT-33", "W1-analyst", "SKIPPED", "demo analyst sign-in unavailable", "NO_TEST_ACCOUNT");

  // AT-02 / AT-13: validation runs before any database call. Bad input is 422 with a field path.
  if (reception) {
    const r = await api("POST", `/api/v1/requests/${NIL}/receive`, { token: reception, body: {} });
    check("AT-02", "W1-validate-receive", "receive with empty body refused (422 VALIDATION)", r.status === 422 && errCode(r) === "VALIDATION", `status=${r.status}`);
    const bad = await api("GET", "/api/v1/samples/not-a-uuid", { token: reception });
    check("AT-02", "W1-bad-uuid", "non-UUID sample id refused (422)", bad.status === 422, `status=${bad.status}`);
    const mal = await api("POST", "/api/v1/requests", { token: reception, raw: "{not json" });
    check("AT-02", "W1-bad-json", "malformed JSON refused (400 BAD_JSON)", mal.status === 400 && errCode(mal) === "BAD_JSON", `status=${mal.status}`);
    const bogus = await api("POST", `/api/v1/samples/${demoSampleId ?? NIL}/status`, { token: reception, body: { expected_version: 1, to: "Destroyed" } });
    check("AT-02", "W1-enum", "status outside the allowed list refused (422)", bogus.status === 422, `status=${bogus.status}`);
    // Optimistic lock: a stale version must not change the sample (AT-02, concurrency).
    if (demoSampleId) {
      const stale = await api("POST", `/api/v1/samples/${demoSampleId}/status`, { token: reception, body: { expected_version: 999, to: "Accepted" } });
      check("AT-02", "W1-version", "stale expected_version refused (409 VERSION_CONFLICT)", stale.status === 409 && errCode(stale) === "VERSION_CONFLICT", `status=${stale.status} code=${errCode(stale)}`);
    }
  } else rec("AT-02", "W1-reception", "SKIPPED", "reception test sign-in unavailable", "NO_TEST_ACCOUNT");

  // AT-33: BR-15 blinding on the sample read. The analyst must not see requester identity; admin may.
  // W2 (DEC-68): the analyst can only read a sample assigned to them, so the blinding check uses the assigned
  // SIMULATED sample SMP-2026-00510 (was DEMO-S-0001, which is correctly hidden from the analyst since migration 0020).
  const blindSampleId = (await rest(admin, "GET", "samples", "?select=id&sample_no=eq.SMP-2026-00510")).json?.[0]?.id ?? null;
  if (analyst && admin && blindSampleId) {
    const a = await api("GET", `/api/v1/samples/${blindSampleId}`, { token: analyst });
    const aData = a.json?.data ?? {};
    const hidden = !("requester_id" in aData) && !("requester_name" in aData);
    check("AT-33", "W1-blind-analyst", "analyst sample read: requester fields removed (BR-15)", a.status === 200 && hidden, `status=${a.status} keys=${Object.keys(aData).join(",")}`);
    const b = await api("GET", `/api/v1/samples/${blindSampleId}`, { token: admin });
    check("AT-33", "W1-blind-admin", "admin sample read: requester_id key present", b.status === 200 && "requester_id" in (b.json?.data ?? {}), `status=${b.status}`);
  }

  // Correlation id (NFR-07): the header and the body carry the same id; a client UUID is echoed.
  {
    const want = "9b1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
    const r = await api("GET", `/api/v1/samples/${demoSampleId ?? NIL}`, { token: analyst ?? undefined, headers: { "x-correlation-id": want } });
    check("AT-33", "W1-corr", "client correlation id echoed in header and body", r.headers.get("x-correlation-id") === want && r.json?.correlation_id === want, `header=${r.headers.get("x-correlation-id")}`);
  }
} 

function validReceive() {
  return { type: "Sample", product_id: NIL, batch_id: NIL, quantity: 1, unit_code: "g", seal_status: "INTACT", location_id: NIL };
}
async function uploadEvidence(token, id) {
  const form = new FormData();
  form.append("expected_version", "1");
  form.append("title", "W1 test");
  form.append("file", new Blob([Buffer.from("%PDF-1.4 test")], { type: "application/pdf" }), "test.pdf");
  const r = await fetch(`${APP}/api/v1/samples/${id}/evidence`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status, json };
}


// ---- Wave 2 (Station 2B): /api/v1 routes for M03, M04, M05, M07, M13 and DEC-68 scope -----------------------------
// Read-only and pre-write refusals run always. Refusals that write only a refusal audit row, and positive writes,
// run only with RUN_MUTATING_OQ=1 (SIMULATED rows, prefix OQ-W2-<stamp>). Expected codes match lib/domain/wave2.ts.
const GATED = process.env.RUN_MUTATING_OQ === "1";
const W2_STAMP = new Date().toISOString().slice(0, 16).replace(/-/g, "").replace("T", "-").replace(":", "");
const W2_PREFIX = `OQ-W2-${W2_STAMP}`;
const W2_RUN_IDS = [];
const dmTok = await signIn("dept-manager.test@sbdma-lims.invalid");
const ioTok = await signIn("instrument-officer.test@sbdma-lims.invalid");
const tcTok = await signIn("training-coordinator.test@sbdma-lims.invalid");
const usersRows = await rest(admin, "GET", "users", "?select=id,username,auth_user_id&username=in.(test.training-coordinator,test.instrument-officer,test.dept-manager,demo.analyst)");
const uid = (name) => (Array.isArray(usersRows.json) ? usersRows.json.find((u) => u.username === name)?.id : null) ?? null;
const simRows = await rest(admin, "GET", "samples", "?select=id,version&sample_no=eq.SMP-2026-00510");
const simSample = simRows.json?.[0] ?? null;
const simAssign = simSample ? await rest(admin, "GET", "test_assignments", `?select=id,analyst_id,test_id,instrument_id&sample_id=eq.${simSample.id}`) : null;
const simAssignment = simAssign?.json?.[0] ?? null;
// Reference lookups go through the role-checked read RPCs (these tables have no SELECT grant, T-DB-09).
async function adminRpcList(fn) {
  if (!admin) return null;
  const r = await fetch(`${SUPA}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${admin}`, "Content-Type": "application/json" }, body: "{}" });
  return r.ok ? await r.json() : null;
}
const testIdOf = async (code) => (await adminRpcList("wf_list_test_definitions"))?.find((t) => t.code === code)?.id ?? null;
const T_TEXT = await testIdOf("DEMO-TST-TEXT");
const T_ASSAY = await testIdOf("DEMO-TST-ASSAY");
const SPEC_DRAFT = (await adminRpcList("wf_list_spec_versions"))?.find((v) => v.version_label === "SIM-W2-v2-DRAFT")?.id ?? null;
const SPEC_OK = (await adminRpcList("wf_list_spec_versions"))?.find((v) => v.version_label === "SIM-W2-v1")?.id ?? null;
const METHOD_OK = (await adminRpcList("wf_list_method_versions"))?.find((v) => v.version_label === "SIM-W2-v1")?.id ?? null;
const INST_OK = (await rest(admin, "GET", "instruments", "?select=id&asset_code=eq.SIM-W2-OK-01")).json?.[0]?.id ?? null;
const INST_EXP = (await rest(admin, "GET", "instruments", "?select=id&asset_code=eq.SIM-W2-EXP-01")).json?.[0]?.id ?? null;
const QC_DEPT = (await rest(admin, "GET", "departments", "?select=id,version&code=eq.DEMO-QC")).json?.[0] ?? null;
const DEMO_SAMPLE = demoSampleId;
const SIM_ID = simSample?.id ?? NIL;

if (reachable) {
  // Read-only: scope (GAP-W1-ANALYST-SAMPLES-SCOPE, DEC-68) — positive and negative.
  if (analyst) {
    const pos = await api("GET", `/api/v1/samples/${SIM_ID}`, { token: analyst });
    check("AT-33", "W2-scope-pos", "DEC-68 positive: ANALYST reads the sample assigned to them (200)", pos.status === 200, `status=${pos.status}`);
    const neg = await api("GET", `/api/v1/samples/${DEMO_SAMPLE ?? NIL}`, { token: analyst });
    check("AT-33", "W2-scope-neg", "DEC-68 negative: ANALYST is blocked from an unassigned sample (404)", neg.status === 404 || neg.status === 403, `status=${neg.status}`);
    // BR-15 (M03): manufacturers are closed to ANALYST, and the product projection hides manufacturer_id.
    const ml = await api("GET", "/api/v1/manufacturers", { token: analyst });
    check("AT-33", "W2-br15-manuf-analyst", "ANALYST refused the manufacturer list (403 FORBIDDEN_ROLE)", ml.status === 403 && errCode(ml) === "FORBIDDEN_ROLE", `status=${ml.status} code=${errCode(ml)}`);
    const pa = await api("GET", "/api/v1/products", { token: analyst });
    const paRows = Array.isArray(pa.json?.data) ? pa.json.data : [];
    check("AT-33", "W2-br15-products-analyst", "BR-15: ANALYST product rows carry no manufacturer_id", pa.status === 200 && paRows.every((r) => !("manufacturer_id" in r)), `status=${pa.status} rows=${paRows.length}`);
    // The analyst evidence refusal happens before any upload (role pre-check, no object written).
    const ea = await w2Upload(analyst, "SOP", "W2 analyst SOP");
    check("AT-33", "W2-evidence-analyst", "ANALYST refused SOP upload (403 FORBIDDEN_ROLE, no upload)", ea.status === 403 && errCode(ea) === "FORBIDDEN_ROLE", `status=${ea.status} code=${errCode(ea)}`);
    const aa = await api("POST", `/api/v1/samples/${SIM_ID}/assignments`, { token: analyst, body: { expected_version: simSample?.version ?? 1, test_id: T_TEXT ?? NIL, method_version_id: METHOD_OK ?? NIL, spec_version_id: SPEC_OK ?? NIL, analyst_id: uid("demo.analyst") ?? NIL } });
    check("AT-03", "W2-assign-analyst", "ANALYST refused to assign a test (403)", aa.status === 403, `status=${aa.status} code=${errCode(aa)}`);
  } else rec("AT-33", "W2-analyst", "SKIPPED", "demo analyst sign-in unavailable", "NO_TEST_ACCOUNT");

  // Anonymous: every Wave 2 write is refused before the body is read (AT-13).
  {
    const a1 = await api("POST", `/api/v1/samples/${NIL}/assignments`, { body: {} });
    check("AT-13", "W2-anon-assign", "anonymous assignment refused (401)", a1.status === 401 && errCode(a1) === "UNAUTHENTICATED", `status=${a1.status}`);
    const a2 = await api("POST", "/api/v1/evidence", { body: {} });
    check("AT-13", "W2-anon-evidence", "anonymous evidence upload refused (401)", a2.status === 401, `status=${a2.status}`);
  }

  // Validation: refused by zod before any database call (422 VALIDATION with a field path).
  if (dmTok) {
    const v1 = await api("POST", `/api/v1/samples/${NIL}/assignments`, { token: dmTok, body: {} });
    check("AT-02", "W2-validate-assign", "assignment with an empty body refused (422 VALIDATION)", v1.status === 422 && errCode(v1) === "VALIDATION", `status=${v1.status}`);
    const v2 = await api("POST", `/api/v1/test-assignments/${NIL}/runs`, { token: dmTok, body: { instrument_id: "not-a-uuid" } });
    check("AT-02", "W2-validate-run", "start-run with a non-UUID instrument refused (422)", v2.status === 422, `status=${v2.status}`);
    const v3 = await api("PATCH", `/api/v1/departments/${QC_DEPT?.id ?? NIL}`, { token: dmTok, body: { expected_version: 1, manager_user_id: null } });
    check("AT-02", "W2-validate-dept", "department update without a reason refused (422)", v3.status === 422, `status=${v3.status}`);
    // Stale version on a department: refused before any change (409 VERSION_CONFLICT, nothing written).
    const v4 = await api("PATCH", `/api/v1/departments/${QC_DEPT?.id ?? NIL}`, { token: dmTok, body: { expected_version: 999999, manager_user_id: null, reason: "OQ-W2 stale version probe" } });
    check("AT-02", "W2-dept-version", "stale department version refused (409 VERSION_CONFLICT)", v4.status === 409 && errCode(v4) === "VERSION_CONFLICT", `status=${v4.status} code=${errCode(v4)}`);
  } else rec("AT-03", "W2-dept-manager", "SKIPPED", "dept-manager test sign-in unavailable", "NO_TEST_ACCOUNT");

  // AT-03 read: the specification and method versions the assignment depends on (Approved and Draft, seeded).
  if (dmTok) {
    const sv = await api("GET", "/api/v1/specification-versions", { token: dmTok });
    const svRows = Array.isArray(sv.json?.data) ? sv.json.data : [];
    const okRow = svRows.find((r) => r.version_label === "SIM-W2-v1");
    const drRow = svRows.find((r) => r.version_label === "SIM-W2-v2-DRAFT");
    check("AT-03", "W2-spec-read", "specification versions: SIM-W2-v1 approved, SIM-W2-v2-DRAFT not approved", sv.status === 200 && !!okRow?.approved_by && !!drRow && !drRow.approved_by, `status=${sv.status} n=${svRows.length}`);
    const mv = await api("GET", "/api/v1/method-versions", { token: dmTok });
    const mvRows = Array.isArray(mv.json?.data) ? mv.json.data : [];
    check("AT-03", "W2-method-read", "method versions: SIM-W2-v1 Effective and a Draft version present", mv.status === 200 && mvRows.some((r) => r.version_label === "SIM-W2-v1" && r.approval_status === "Effective") && mvRows.some((r) => r.approval_status === "Draft"), `status=${mv.status} n=${mvRows.length}`);
    const dp = await api("GET", "/api/v1/departments", { token: dmTok });
    check("AT-03", "W2-dept-read", "department directory readable by DEPT_MANAGER (200)", dp.status === 200, `status=${dp.status}`);
    const df = await api("GET", "/api/v1/dosage-forms", { token: dmTok });
    check("AT-03", "W2-dosage-read", "pharmaceutical forms readable by DEPT_MANAGER (200)", df.status === 200 && Array.isArray(df.json?.data), `status=${df.status}`);
    const tl = await api("GET", "/api/v1/tests", { token: dmTok });
    const tlRows = Array.isArray(tl.json?.data) ? tl.json.data : [];
    check("AT-03", "W2-test-read", "test catalogue readable by DEPT_MANAGER (DEMO-TST-TEXT listed)", tl.status === 200 && tlRows.some((t) => t.code === "DEMO-TST-TEXT"), `status=${tl.status} n=${tlRows.length}`);
  }

  // AT-04 read: the fixture instruments show the expected calibration state.
  if (ioTok) {
    const ins = await api("GET", "/api/v1/instruments", { token: ioTok });
    const insRows = Array.isArray(ins.json?.data) ? ins.json.data : [];
    const ok1 = insRows.find((r) => r.asset_code === "SIM-W2-OK-01");
    const ex1 = insRows.find((r) => r.asset_code === "SIM-W2-EXP-01");
    check("AT-04", "W2-inst-read", "instruments: SIM-W2-OK-01 Active, SIM-W2-EXP-01 Calibration_Expired", ins.status === 200 && ok1?.status === "Active" && ex1?.status === "Calibration_Expired", `status=${ins.status} ok=${ok1?.status} exp=${ex1?.status}`);
    // Calibration evidence without a certificate document is refused (422 VALIDATION from zod, before the database).
    const cal = await api("POST", `/api/v1/instruments/${INST_OK ?? NIL}/calibrations`, { token: ioTok, body: { performed_at: "2026-12-30T00:00:00Z", due_at: "2027-12-30T00:00:00Z", outcome: "PASS" } });
    check("AT-04", "W2-cal-validate", "calibration without a certificate refused (422 VALIDATION)", cal.status === 422, `status=${cal.status}`);
  } else rec("AT-04", "W2-instrument-officer", "SKIPPED", "instrument-officer test sign-in unavailable", "NO_TEST_ACCOUNT");

  // Correlation id on a refusal (AT-13, NFR-07): echoed in the header and the body.
  if (dmTok) {
    const want = "7c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
    const r = await api("POST", `/api/v1/samples/${NIL}/assignments`, { token: dmTok, body: {}, headers: { "x-correlation-id": want } });
    check("AT-33", "W2-corr", "correlation id echoed on a Wave 2 refusal", r.headers.get("x-correlation-id") === want && r.json?.correlation_id === want, `header=${r.headers.get("x-correlation-id")}`);
  }

  // ---- gated: refusals that write one audit row each, and positive evidence uploads (SIMULATED) ----------------
  if (!GATED) {
    for (const [at, id, desc] of [
      ["AT-03", "W2-G-spec-draft", "assign with a Draft spec version refused (422) [gated]"],
      ["AT-03", "W2-G-dup", "assign a test already assigned refused (409) [gated]"],
      ["AT-04", "W2-G-cal-expired", "start run on an expired instrument refused (422 CALIBRATION_EXPIRED) [gated]"],
      ["AT-04", "W2-G-run-ok", "start run on a valid instrument allowed (201) [gated]"],
      ["AT-05", "W2-G-self-assess", "self-assessment refused (403) [gated]"],
      ["AT-05", "W2-G-self-auth", "self method-authorization refused (403) [gated]"],
      ["AT-05", "W2-G-self-inst", "self instrument-authorization refused (403) [gated]"],
      ["AT-33", "W2-G-evidence-cal", "INSTRUMENT_OFFICER uploads a calibration certificate (201) [gated]"],
      ["AT-33", "W2-G-evidence-tr", "TRAINING_COORDINATOR uploads a training record (201) [gated]"],
    ]) rec(at, id, "SKIPPED", desc, "RUN_MUTATING_OQ not set");
  } else {
    const tag = (t) => `${W2_PREFIX} ${t}`;
    // AT-03: unapproved spec version refused (422); the refusal audit row is written.
    if (!(SPEC_DRAFT && T_TEXT && METHOD_OK && SPEC_OK && simSample && dmTok)) {
      check("AT-03", "W2-G-prereq", tag("fixture lookup for the AT-03 refusal (spec, method, test, sample)"), false, `spec_draft=${!!SPEC_DRAFT} test_text=${!!T_TEXT} method=${!!METHOD_OK} spec_ok=${!!SPEC_OK}`);
    }
    if (dmTok && SPEC_DRAFT && T_TEXT && METHOD_OK && SPEC_OK && simSample) {
      const r = await api("POST", `/api/v1/samples/${SIM_ID}/assignments`, { token: dmTok, body: { expected_version: simSample.version, test_id: T_TEXT, method_version_id: METHOD_OK, spec_version_id: SPEC_DRAFT, analyst_id: uid("demo.analyst") } });
      check("AT-03", "W2-G-spec-draft", tag("assign with a Draft spec refused (422 SPEC_VERSION_NOT_APPROVED)"), r.status === 422 && errCode(r) === "SPEC_VERSION_NOT_APPROVED", `status=${r.status} code=${errCode(r)}`);
    }
    // AT-03: a test already assigned to the sample is refused (409), with the sample version read just before.
    if (!(T_ASSAY && METHOD_OK && SPEC_OK && simSample && dmTok)) {
      check("AT-03", "W2-G-dup-prereq", tag("fixture lookup for the duplicate-assignment refusal"), false, `test_assay=${!!T_ASSAY}`);
    }
    if (dmTok && T_ASSAY && METHOD_OK && SPEC_OK && simSample) {
      const cur = (await rest(admin, "GET", "samples", `?select=version&id=eq.${SIM_ID}`)).json?.[0]?.version ?? simSample.version;
      const r = await api("POST", `/api/v1/samples/${SIM_ID}/assignments`, { token: dmTok, body: { expected_version: cur, test_id: T_ASSAY, method_version_id: METHOD_OK, spec_version_id: SPEC_OK, analyst_id: uid("demo.analyst") } });
      check("AT-03", "W2-G-dup", tag("assign of an already-assigned test refused (409 ALREADY_ASSIGNED)"), r.status === 409 && errCode(r) === "ALREADY_ASSIGNED", `status=${r.status} code=${errCode(r)}`);
    }
    // AT-04: the analyst starts a run on the fixture assignment with the expired instrument (422 CALIBRATION_EXPIRED).
    if (analyst && simAssignment && INST_EXP) {
      const r = await api("POST", `/api/v1/test-assignments/${simAssignment.id}/runs`, { token: analyst, body: { instrument_id: INST_EXP } });
      check("AT-04", "W2-G-cal-expired", tag("start run on expired instrument refused (422 CALIBRATION_EXPIRED)"), r.status === 422 && errCode(r) === "CALIBRATION_EXPIRED", `status=${r.status} code=${errCode(r)}`);
    }
    // AT-04 positive: the valid instrument allows the start; the run ID goes into the evidence.
    if (analyst && simAssignment && INST_OK) {
      const r = await api("POST", `/api/v1/test-assignments/${simAssignment.id}/runs`, { token: analyst, body: { instrument_id: INST_OK } });
      const runId = r.json?.data?.run_id ?? null;
      if (runId) W2_RUN_IDS.push(runId);
      check("AT-04", "W2-G-run-ok", tag("start run on valid instrument allowed (201)") , r.status === 201 && !!runId, `status=${r.status} run=${runId ?? "none"} code=${errCode(r)}`);
    }
    // AT-05: self-assessment and self-authorization refused (403). Each refusal writes one audit row.
    const tcId = uid("test.training-coordinator");
    const ioId = (await rest(admin, "GET", "users", "?select=id&username=eq.test.instrument-officer")).json?.[0]?.id ?? null;
    if (tcTok && tcId) {
      const r1 = await api("POST", "/api/v1/competencies", { token: tcTok, body: { user_id: tcId, assessment_type: "WRITTEN", outcome: "COMPETENT" } });
      check("AT-05", "W2-G-self-assess", tag("self-assessment refused (403 SELF_ASSESSMENT)"), r1.status === 403 && errCode(r1) === "SELF_ASSESSMENT", `status=${r1.status} code=${errCode(r1)}`);
      const r2 = await api("POST", "/api/v1/method-authorizations", { token: tcTok, body: { user_id: tcId, method_version_id: METHOD_OK ?? NIL, valid_from: "2026-12-30" } });
      check("AT-05", "W2-G-self-auth", tag("self method-authorization refused (403 SELF_AUTHORIZATION)"), r2.status === 403 && errCode(r2) === "SELF_AUTHORIZATION", `status=${r2.status} code=${errCode(r2)}`);
    }
    if (ioTok && ioId && INST_OK) {
      const ioSelf = (await rest(admin, "GET", "users", "?select=id&username=eq.test.instrument-officer")).json?.[0]?.id;
      const r3 = await api("POST", "/api/v1/instrument-authorizations", { token: ioTok, body: { user_id: ioSelf, instrument_id: INST_OK, valid_from: "2026-12-30" } });
      check("AT-05", "W2-G-self-inst", tag("self instrument-authorization refused (403 SELF_AUTHORIZATION)"), r3.status === 403 && errCode(r3) === "SELF_AUTHORIZATION", `status=${r3.status} code=${errCode(r3)}`);

      // DEPT_SCOPE_MISMATCH over HTTP (DEC-70, owner 2C-1 item 4). The account is DEPT_MANAGER scoped to DEMO-MICRO only.
      // A PATCH on DEMO-QC uses the current version and a valid reason, so only the scope check can refuse it.
      // Expected: 403 DEPT_SCOPE_MISMATCH and one refusal audit row. Gated: the refusal writes an audit row (SIMULATED run).
      const scopedTok = await signIn("dept-manager-micro.test@sbdma-lims.invalid");
      if (!scopedTok || !QC_DEPT?.id) {
        check("AT-03", "W2-G-dept-scope-prereq", tag("fixture lookup for the scoped DEPT_MANAGER refusal (DEMO-MICRO account, DEMO-QC department)"), false, `scoped_token=${!!scopedTok} qc=${!!QC_DEPT?.id}`);
      } else {
        const rs = await api("PATCH", `/api/v1/departments/${QC_DEPT.id}`, { token: scopedTok, body: { expected_version: QC_DEPT.version, manager_user_id: null, reason: tag("scope probe") } });
        check("AT-03", "W2-G-dept-scope", tag("DEPT_MANAGER scoped to DEMO-MICRO refused on DEMO-QC (403 DEPT_SCOPE_MISMATCH)"), rs.status === 403 && errCode(rs) === "DEPT_SCOPE_MISMATCH", `status=${rs.status} code=${errCode(rs)}`);
      }
    }
    // AT-33 / evidence: positive uploads for the two Wave 2 folders (SIMULATED PDFs; document IDs go into the evidence).
    if (ioTok) {
      const e1 = await w2Upload(ioTok, "CALIBRATION_CERT", `${W2_PREFIX} calibration certificate (SIMULATED)`);
      check("AT-33", "W2-G-evidence-cal", tag("INSTRUMENT_OFFICER uploads a calibration certificate (201)"), e1.status === 201 && /^[0-9a-f]{64}$/.test(e1.json?.data?.content_hash ?? ""), `status=${e1.status} code=${errCode(e1)} doc=${e1.json?.data?.document_id ?? "none"}`);
      const e3 = await w2Upload(ioTok, "TRAINING_RECORD", `${W2_PREFIX} training record (SIMULATED)`);
      check("AT-33", "W2-G-evidence-io-tr", tag("INSTRUMENT_OFFICER refused for a training record (403)"), e3.status === 403, `status=${e3.status} code=${errCode(e3)}`);
    }
    if (tcTok) {
      const e2 = await w2Upload(tcTok, "TRAINING_RECORD", `${W2_PREFIX} training record (SIMULATED)`);
      check("AT-33", "W2-G-evidence-tr", tag("TRAINING_COORDINATOR uploads a training record (201)"), e2.status === 201, `status=${e2.status} code=${errCode(e2)} doc=${e2.json?.data?.document_id ?? "none"}`);
    }
  }
}

async function w2Upload(token, kind, title) {
  const form = new FormData();
  form.append("kind", kind);
  form.append("title", title);
  form.append("file", new Blob([Buffer.from("%PDF-1.4 SIMULATED W2")], { type: "application/pdf" }), "simulated.pdf");
  const r = await fetch(`${APP}/api/v1/evidence`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status, json };
}

// Accounts that the Demo does not have. Recorded as skipped, never as passed.
for (const [at, role] of [["AT-20", "AI_SERVICE"], ["AT-09", "TECH_REVIEWER / AUTHORIZED_APPROVER"], ["AT-34", "IT_INFRA_LEAD"]]) {
  rec(at, `API-${role}`, "SKIPPED", `role ${role} has no Demo test account`, "NO_TEST_ACCOUNT");
}

// Not built in the Demo (no API surface to test).
for (const at of ["AT-11", "AT-12", "AT-15", "AT-16", "AT-17", "AT-18", "AT-19", "AT-21", "AT-22", "AT-23", "AT-25", "AT-26", "AT-27", "AT-28", "AT-29"]) {
  rec(at, "API-surface", "SKIPPED", "NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)");
}
rec("AT-14", "API-restore", "SKIPPED", "DEFERRED: restore test is tied to the backup work (DEC-55)");
rec("AT-24", "API-sync", "SKIPPED", "NOT_IN_DEMO: offline sync endpoints not built (DB idempotency is checked in oq_db_checks)");

// Station 2C-2 (M03/M04) read-only checks: role refusals and one validation refusal. No write reaches the database.
if (reachable && analyst) {
  for (const route of ["/api/v1/requesters", "/api/v1/batches", "/api/v1/matrix-links"]) {
    const r = await api("GET", route, { token: analyst });
    check("AT-33", `W2C2-analyst-${route.split("/").pop()}`, `ANALYST refused ${route} (403 FORBIDDEN_ROLE)`, r.status === 403 && errCode(r) === "FORBIDDEN_ROLE", `status=${r.status} code=${errCode(r)}`);
  }
  const an = await api("PATCH", `/api/v1/requesters/${NIL}`, { token: analyst, body: { expected_version: 1, code: "X", name: "X", active: false } });
  check("AT-33", "W2C2-analyst-requester-patch", "ANALYST refused to disable a requester (403, no soft-disable by analyst)", an.status === 403, `status=${an.status} code=${errCode(an)}`);
}
if (reachable) {
  const anon = await api("GET", "/api/v1/requesters");
  check("AT-33", "W2C2-anon-requesters", "anonymous requester list refused (401)", anon.status === 401 && errCode(anon) === "UNAUTHENTICATED", `status=${anon.status}`);
  if (qa) {
    const mx = await api("GET", "/api/v1/matrix-links", { token: qa });
    check("AT-16", "W2C2-qa-matrix-read", "QA_OFFICER reads the product-test matrix (200, list)", mx.status === 200 && Array.isArray(mx.json?.data), `status=${mx.status}`);
    const bt = await api("GET", "/api/v1/batches", { token: qa });
    check("AT-33", "W2C2-qa-batches-read", "QA_OFFICER reads batches (200, list)", bt.status === 200 && Array.isArray(bt.json?.data), `status=${bt.status}`);
  }
  const vd = await api("PATCH", `/api/v1/requesters/${NIL}`, { token: qa ?? analyst, body: { name: "X" } });
  check("AT-02", "W2C2-requester-validate", "requester PATCH without expected_version refused (422 VALIDATION, no write)", vd.status === 422 && errCode(vd) === "VALIDATION", `status=${vd.status} code=${errCode(vd)}`);
}

// ---- Wave 3 (Station 3B): /api/v1/wf3 routes for M06, M08, M09, M10 (DEC-74, DEC-75) ----------------------------------
// Ungated: anonymous refusals, strict-zod validation (422, no DB call), role-scope reads. Nothing is written.
// Gated (RUN_MUTATING_OQ=1): refusals that write one refusal audit row each. Each must be non-2xx (never 200 on refusal).
// Tagged SIMULATED with prefix OQ-W3-<stamp>. Positive chains (balance, retest, timepoint pull) need seeded runs and
// lots, so they are covered by the live DB suite (tests/db/station3a_tests.sql), not by this file.
const W3_GATED = process.env.RUN_MUTATING_OQ === "1";
const W3_STAMP = new Date().toISOString().slice(0, 16).replace(/-/g, "").replace("T", "-").replace(":", "");
const W3_PREFIX = `OQ-W3-${W3_STAMP}`;
const W3_ROUTES = [
  ["POST", "/api/v1/wf3/specifications", { code: "X" }],
  ["POST", `/api/v1/wf3/spec-versions/${NIL}/approve`, { reason: "X" }],
  ["POST", `/api/v1/wf3/oos/${NIL}/advance`, { phase: "Closed" }],
  ["POST", "/api/v1/wf3/results", { run_id: NIL, test_definition_id: NIL, value_numeric: 1 }],
  ["POST", `/api/v1/wf3/runs/${NIL}/retest-approval`, { reason: "X" }],
  ["POST", "/api/v1/wf3/reagent-lots", { reagent_id: NIL, lot_no: "X", expiry_at: "2030-01-01T00:00:00Z" }],
  ["POST", `/api/v1/wf3/lots/reagent/${NIL}/movements`, { direction: "OUT", quantity: 1 }],
  ["POST", "/api/v1/wf3/stability/protocols", { code: "X", title: "X", study_type: "X" }],
  ["POST", "/api/v1/wf3/stability/studies", { protocol_id: NIL, product_id: NIL, batch_id: NIL }],
];

if (reachable) {
  // Anonymous: every sampled write route refuses with 401 before any body is read.
  for (const [m, route, body] of W3_ROUTES) {
    const r = await api(m, route, { body });
    check("AT-33", `W3-anon-${route.replace(/\/[0-9a-f-]{36}/g, "/:id").slice(8)}`, "anonymous write refused (401), no write", r.status === 401 && errCode(r) === "UNAUTHENTICATED", `status=${r.status}`);
  }
  // Strict zod: an unknown field is a 422 VALIDATION, raised before any RPC runs (no write).
  if (analyst) {
    for (const [m, route, body] of W3_ROUTES.slice(0, 4)) {
      const r = await api(m, route, { token: analyst, body: { ...body, unexpected_field: 1 } });
      check("AT-02", `W3-strict-${route.split("/").slice(3).join("-")}`, "unknown field refused (422 VALIDATION, strict schema, no write)", r.status === 422 && errCode(r) === "VALIDATION", `status=${r.status} code=${errCode(r)}`);
    }
    const bad = await api("POST", `/api/v1/wf3/spec-versions/not-a-uuid/approve`, { token: analyst, body: { reason: "X" } });
    check("AT-02", "W3-uuid-path", "non-UUID path id refused (422 VALIDATION)", bad.status === 422 && errCode(bad) === "VALIDATION", `status=${bad.status}`);
    const kind = await api("GET", "/api/v1/wf3/lots/bogus", { token: analyst });
    check("AT-08", "W3-lot-kind", "unknown lot kind refused (422 KIND_INVALID)", kind.status === 422 && errCode(kind) === "KIND_INVALID", `status=${kind.status}`);
    // M08 status and movement validation (no DB call): status must be in the approved list; direction and quantity strict.
    const st = await api("POST", `/api/v1/wf3/lots/reagent/${NIL}/status`, { token: analyst, body: { status: "Expired" } });
    check("AT-08", "W3-lot-status-vocab", "lot status outside Released/On_Hold/Quarantine refused (422)", st.status === 422 && errCode(st) === "VALIDATION", `status=${st.status}`);
    const mv = await api("POST", `/api/v1/wf3/lots/reagent/${NIL}/movements`, { token: analyst, body: { direction: "OUT", quantity: -5 } });
    check("AT-08", "W3-lot-qty-negative", "negative movement quantity refused (422, append-only ledger never receives it)", mv.status === 422 && errCode(mv) === "VALIDATION", `status=${mv.status}`);
    // ANALYST scope (BR-15): read only, 200 with a list. Anonymous read refused.
    const oos = await api("GET", "/api/v1/wf3/oos", { token: analyst });
    check("AT-07", "W3-oos-analyst-read", "ANALYST reads OOS list within scope (200, list)", oos.status === 200 && Array.isArray(oos.json?.data), `status=${oos.status}`);
  } else rec("AT-02", "W3-strict", "SKIPPED", "demo analyst sign-in unavailable", "NO_TEST_ACCOUNT");
  const oosAnon = await api("GET", "/api/v1/wf3/oos");
  check("AT-07", "W3-oos-anon", "anonymous OOS read refused (401)", oosAnon.status === 401, `status=${oosAnon.status}`);
}

// Gated: refusals that write one refusal audit row each (SIMULATED, OQ-W3 prefix). No 2xx may come back on refusal.
const W3_RUN_IDS = [];
if (W3_GATED && reachable && analyst) {
  const notOk = (r) => r.status >= 400 && r.json?.ok === false;
  const g = [
    ["AT-07", "W3-G-approve-spec-analyst", "ANALYST cannot approve a spec version (refused, not 2xx)", () => api("POST", `/api/v1/wf3/spec-versions/${NIL}/approve`, { token: analyst, body: { reason: `${W3_PREFIX} refusal probe` } })],
    ["AT-07", "W3-G-oos-advance-analyst", "ANALYST cannot advance an OOS case (refused, not 2xx)", () => api("POST", `/api/v1/wf3/oos/${NIL}/advance`, { token: analyst, body: { phase: "Closed", root_cause: `${W3_PREFIX} probe`, disposition: "probe" } })],
    ["AT-08", "W3-G-retest-approve-analyst", "ANALYST cannot approve a retest (refused, not 2xx)", () => api("POST", `/api/v1/wf3/runs/${NIL}/retest-approval`, { token: analyst, body: { reason: `${W3_PREFIX} probe` } })],
    ["AT-06", "W3-G-result-missing-run", "result on a missing run refused (not 2xx, no write)", () => api("POST", "/api/v1/wf3/results", { token: analyst, body: { run_id: NIL, test_definition_id: NIL, value_numeric: 1 } })],
    ["AT-08", "W3-G-lot-movement-missing", "QA_OFFICER: ledger movement on a missing lot refused (404 or 422, no write)", () => api("POST", `/api/v1/wf3/lots/reagent/${NIL}/movements`, { token: qa, body: { direction: "OUT", quantity: 1, reason: `${W3_PREFIX} probe` } })],
    ["AT-08", "W3-G-lot-status-analyst", "ANALYST cannot change lot release status (refused, not 2xx)", () => api("POST", `/api/v1/wf3/lots/reagent/${NIL}/status`, { token: analyst, body: { status: "Released", reason: `${W3_PREFIX} probe` } })],
    ["AT-08", "W3-G-protocol-analyst", "ANALYST cannot create a stability protocol (refused, not 2xx)", () => api("POST", "/api/v1/wf3/stability/protocols", { token: analyst, body: { code: `${W3_PREFIX}-P`, title: "probe", study_type: "Long_Term" } })],
    ["AT-08", "W3-G-chamber-analyst", "ANALYST cannot change a stability chamber status (refused, not 2xx)", () => api("POST", `/api/v1/wf3/stability/chambers/${NIL}/status`, { token: analyst, body: { status: "Active", reason: `${W3_PREFIX} probe` } })],
    ["AT-08", "W3-G-pull-missing", "pulling a missing timepoint refused (not 2xx)", () => api("POST", `/api/v1/wf3/stability/timepoints/${NIL}/pull`, { token: analyst, body: { sample_id: NIL } })],
  ];
  for (const [at, id, desc, run] of g) {
    const r = await run();
    // Missing-lot movement: the label promises 404 or 422 exactly (3C-1 tightening of the 3B check, which accepted any 4xx).
    const ok = id === "W3-G-lot-movement-missing" ? ([404, 422].includes(r.status) && r.json?.ok === false) : notOk(r);
    check(at, id, desc, ok, `status=${r.status} code=${errCode(r)}`);
  }
  // The DB suite (station3a_tests) owns the positive and balance chains. The run id goes into the output for traceability.
  W3_RUN_IDS.push(W3_PREFIX);
} else if (!W3_GATED) {
  for (const [at, id] of [["AT-06", "W3-G-results"], ["AT-07", "W3-G-oos"], ["AT-08", "W3-G-retest"], ["AT-08", "W3-G-lots"], ["AT-08", "W3-G-stability"]]) {
    rec(at, id, "SKIPPED", "gated refusal checks: run with RUN_MUTATING_OQ=1 (SIMULATED, OQ-W3 prefix)");
  }
}
// AT-07 is PARTIAL in Wave 3 (approval block and CoA issuance wait for Wave 4, M11/M12). AT-08 is complete within Wave 3.
rec("AT-07", "W3-scope", "PARTIAL", "OOS full cycle built in Wave 3; approval block and CoA issuance (M11/M12) are Wave 4");
rec("AT-03", "W3-scope", "PARTIAL", "AT-03/04/05 stay PARTIAL: M10 screens exist (3C-3) but browser proof is incomplete, see docs/WAVE3_3C3_REPORT.md");

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
// Wave 2 run record (prefix and the SIMULATED run IDs created by gated checks). Kept beside the results, no secrets.
fs.writeFileSync(path.join(path.dirname(OUT), "w2-run-info.json"), JSON.stringify({ run_prefix: GATED ? W2_PREFIX : null, gated: GATED, simulated_run_ids: W2_RUN_IDS }, null, 2));
fs.writeFileSync(path.join(path.dirname(OUT), "w3-run-info.json"), JSON.stringify({ run_prefix: W3_GATED ? W3_PREFIX : null, gated: W3_GATED, simulated_run_ids: W3_RUN_IDS }, null, 2));
const c = results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
console.log("SUMMARY", JSON.stringify(c));
process.exit(results.some((r) => r.status === "FAIL") ? 1 : 0);
