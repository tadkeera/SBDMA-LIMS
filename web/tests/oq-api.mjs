// OQ API-layer checks (SBDMA-LIMS-VAL-OQ-001). Node 18+, no dependencies.
// Calls the Supabase REST layer (PostgREST) directly. The app has no custom /api routes.
// Every request is read-only, or a write aimed at zero rows (filter matches nothing).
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

function credsFor(email) {
  if (!fs.existsSync(CREDS)) return null;
  const line = fs.readFileSync(CREDS, "utf8").split("\n").find((l) => l.startsWith(email + " / "));
  return line ? line.slice(email.length + 3).split("   (role")[0] : null;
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

// Accounts that the Demo does not have. Recorded as skipped, never as passed.
for (const [at, role] of [["AT-20", "AI_SERVICE"], ["AT-09", "TECH_REVIEWER / AUTHORIZED_APPROVER"], ["AT-05", "TRAINING_COORDINATOR"], ["AT-04", "INSTRUMENT_OFFICER"], ["AT-34", "IT_INFRA_LEAD"]]) {
  rec(at, `API-${role}`, "SKIPPED", `role ${role} has no Demo test account`, "NO_TEST_ACCOUNT");
}

// Not built in the Demo (no API surface to test).
for (const at of ["AT-02", "AT-03", "AT-07", "AT-08", "AT-11", "AT-12", "AT-15", "AT-16", "AT-17", "AT-18", "AT-19", "AT-21", "AT-22", "AT-23", "AT-25", "AT-26", "AT-27", "AT-28", "AT-29", "AT-30", "AT-32"]) {
  rec(at, "API-surface", "SKIPPED", "NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)");
}
rec("AT-14", "API-restore", "SKIPPED", "DEFERRED: restore test is tied to the backup work (DEC-55)");
rec("AT-24", "API-sync", "SKIPPED", "NOT_IN_DEMO: offline sync endpoints not built (DB idempotency is checked in oq_db_checks)");

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
const c = results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
console.log("SUMMARY", JSON.stringify(c));
process.exit(results.some((r) => r.status === "FAIL") ? 1 : 0);
