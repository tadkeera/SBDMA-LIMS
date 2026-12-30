// OQ API-layer checks (SBDMA-LIMS-VAL-OQ-001). Node 18+, no dependencies.
// Demo checks call the Supabase REST layer (PostgREST) directly. Wave 1 checks call the app routes under /api/v1 at APP_BASE_URL.
// Every request is read-only, or a refusal/validation call that writes nothing.
// Wave 1 happy-path writes (AT-01, 02, 30, 31, 32, including 409 and SHA-256 upload) are NOT run here. They are
// gated Playwright tests in tests/e2e/oq/01-samples-and-custody.spec.ts, run only with RUN_MUTATING_OQ=1 (Station 1C).
// Output: tests/evidence/oq-latest/api-results.json (no tokens, no keys).
// Requires env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY; DEMO_CREDENTIALS_FILE (default below).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CREDS = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "..", "..", "tests", "evidence", "oq-latest", "api-results.json");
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
  if (analyst && admin && demoSampleId) {
    const a = await api("GET", `/api/v1/samples/${demoSampleId}`, { token: analyst });
    const aData = a.json?.data ?? {};
    const hidden = !("requester_id" in aData) && !("requester_name" in aData);
    check("AT-33", "W1-blind-analyst", "analyst sample read: requester fields removed (BR-15)", a.status === 200 && hidden, `status=${a.status} keys=${Object.keys(aData).join(",")}`);
    const b = await api("GET", `/api/v1/samples/${demoSampleId}`, { token: admin });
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

// Accounts that the Demo does not have. Recorded as skipped, never as passed.
for (const [at, role] of [["AT-20", "AI_SERVICE"], ["AT-09", "TECH_REVIEWER / AUTHORIZED_APPROVER"], ["AT-05", "TRAINING_COORDINATOR"], ["AT-04", "INSTRUMENT_OFFICER"], ["AT-34", "IT_INFRA_LEAD"]]) {
  rec(at, `API-${role}`, "SKIPPED", `role ${role} has no Demo test account`, "NO_TEST_ACCOUNT");
}

// Not built in the Demo (no API surface to test).
for (const at of ["AT-03", "AT-07", "AT-08", "AT-11", "AT-12", "AT-15", "AT-16", "AT-17", "AT-18", "AT-19", "AT-21", "AT-22", "AT-23", "AT-25", "AT-26", "AT-27", "AT-28", "AT-29"]) {
  rec(at, "API-surface", "SKIPPED", "NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)");
}
rec("AT-14", "API-restore", "SKIPPED", "DEFERRED: restore test is tied to the backup work (DEC-55)");
rec("AT-24", "API-sync", "SKIPPED", "NOT_IN_DEMO: offline sync endpoints not built (DB idempotency is checked in oq_db_checks)");

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
const c = results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
console.log("SUMMARY", JSON.stringify(c));
process.exit(results.some((r) => r.status === "FAIL") ? 1 : 0);
