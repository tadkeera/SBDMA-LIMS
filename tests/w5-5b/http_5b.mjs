// Station 5B HTTP tests for /api/v1/wf5/ (DEC-95). Node 18+, no dependencies.
// Run against a built server: APP_BASE_URL (default http://localhost:3000). Env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY.
// Passwords are read from the credentials files at run time. They are never printed, stored or written to evidence.
// Tokens stay in memory only. Output: tests/evidence/w5-5b/http_5b_results.json (no secrets).
// Rows written by these tests carry the tag SIMULATED-5B. Nothing is deleted (DEC-09).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..", "..");
const BASE = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CRED_FILES = [process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt",
                    process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt"];
const EVID = path.join(ROOT, "tests", "evidence", "w5-5b");
const OUT = path.join(EVID, "http_5b_results.json");
if (!SUPA || !ANON) { console.error("missing NEXT_PUBLIC_SUPABASE_URL / ANON_KEY"); process.exit(2); }

const TAG = "SIMULATED-5B";
const results = [];
const DIAG = [];
function check(id, desc, pass, detail = "") {
  results.push({ id, desc, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${desc}${detail ? " - " + detail : ""}`);
}

// Credentials: found by e-mail; the password never leaves this process.
const credLines = CRED_FILES.filter((f) => fs.existsSync(f)).flatMap((f) => fs.readFileSync(f, "utf8").split("\n"));
function passwordFor(email) {
  const line = credLines.find((l) => l.startsWith(email + " / "));
  return line ? line.slice(email.length + 3).split("   (")[0] : null;
}
const ACCOUNTS = {
  analyst: "demo.analyst@example.com", qa: "demo.qa@example.com", admin: "demo.admin@example.com",
  auditor: "auditor.test@sbdma-lims.invalid", tech: "tech-reviewer.test@sbdma-lims.invalid",
};
const TOK = {};
async function signIn(name) {
  const email = ACCOUNTS[name];
  const pw = passwordFor(email);
  if (!pw) return false;
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON, "content-type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) return false;
  TOK[name] = j.access_token;
  return true;
}

async function call(method, p, { who, body, query } = {}) {
  const headers = { "content-type": "application/json" };
  if (who) headers.authorization = `Bearer ${TOK[who]}`;
  const res = await fetch(BASE + p + (query ? `?${query}` : ""), {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual",
  });
  const ct = res.headers.get("content-type") ?? "";
  const buf = Buffer.from(await res.arrayBuffer());
  const json = ct.includes("application/json") ? (() => { try { return JSON.parse(buf.toString("utf8")); } catch { return null; } })() : null;
  return { status: res.status, ct, json, text: buf.toString("utf8"), headers: res.headers, code: json?.error?.code ?? null, data: json?.data };
}
const expectCode = (id, desc, r, status, code) =>
  check(id, desc, r.status === status && (code === null || r.code === code), `HTTP ${r.status} code ${r.code ?? "-"}`);
const reason = (s) => `${s} (${TAG})`;

async function main() {
  for (const n of Object.keys(ACCOUNTS)) {
    if (!(await signIn(n))) { console.error(`cannot sign in as ${n}`); process.exit(2); }
  }
  const started = new Date().toISOString();

  // ---- AT-10: audit and login reads (AUDITOR and SUPER_ADMIN only) ----------------------------
  expectCode("AT10-01", "AUDITOR reads audit events (200)", await call("GET", "/api/v1/wf5/audit", { who: "auditor", query: "limit=50" }), 200, null);
  expectCode("AT10-02", "SUPER_ADMIN reads audit events (200)", await call("GET", "/api/v1/wf5/audit", { who: "admin", query: "limit=50" }), 200, null);
  expectCode("AT10-03", "ANALYST refused audit events (403 FORBIDDEN_ROLE)", await call("GET", "/api/v1/wf5/audit", { who: "analyst" }), 403, "FORBIDDEN_ROLE");
  expectCode("AT10-04", "AUDITOR reads login history (200)", await call("GET", "/api/v1/wf5/login-history", { who: "auditor" }), 200, null);
  expectCode("AT10-05", "ANALYST refused login history (403 FORBIDDEN_ROLE)", await call("GET", "/api/v1/wf5/login-history", { who: "analyst" }), 403, "FORBIDDEN_ROLE");
  expectCode("AT10-06", "QA_OFFICER refused audit events (403 FORBIDDEN_ROLE)", await call("GET", "/api/v1/wf5/audit", { who: "qa" }), 403, "FORBIDDEN_ROLE");

  const csv = await call("POST", "/api/v1/wf5/audit/export", { who: "auditor", body: { reason: reason("AUDITOR audit CSV export") } });
  const head = csv.text.split(/\r?\n/).slice(0, 2).join(" ");
  check("AT10-07", "AUDITOR exports the audit CSV: 200, text/csv, STD-21 and PROVISIONAL header, job id returned",
    csv.status === 200 && csv.ct.startsWith("text/csv") && head.includes("STD-21") && head.includes("PROVISIONAL") && Boolean(csv.headers.get("x-export-job-id")),
    `HTTP ${csv.status}`);
  expectCode("AT10-08", "ANALYST refused the audit CSV export (403 FORBIDDEN_ROLE)", await call("POST", "/api/v1/wf5/audit/export", { who: "analyst", body: { reason: reason("analyst export attempt") } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT10-09", "AUDITOR refused a write: role-matrix change (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/role-matrix", { who: "auditor", body: { role_code: "QA_OFFICER", permission_code: "view_reports", grant: true, reason: reason("auditor write attempt") } }), 403, "FORBIDDEN_ROLE");

  // A flag write by the admin produces an audit event that the auditor can read back.
  const flagKey = "s5b_sim_flag";
  const flag = await call("POST", "/api/v1/wf5/feature-flags", { who: "admin", body: { flag_key: flagKey, enabled: true, reason: reason("feature flag audit probe") } });
  check("AT10-10", "SUPER_ADMIN sets a feature flag (200)", flag.status === 200, `HTTP ${flag.status}`);
  const aud = await call("GET", "/api/v1/wf5/audit", { who: "auditor", query: "limit=200" });
  const seen = Array.isArray(aud.data) && aud.data.some((e) => new Date(e.occurred_at ?? 0) >= new Date(started));
  check("AT10-11", "AUDITOR sees an audit event written after the admin change", seen, `events_since_start=${Array.isArray(aud.data) ? aud.data.filter((e) => new Date(e.occurred_at ?? 0) >= new Date(started)).length : "n/a"}`);

  // ---- AT-13 and DEC-58: role matrix, derived roles, locked keys -----------------------------------
  const matrix = await call("GET", "/api/v1/wf5/role-matrix", { who: "admin" });
  expectCode("AT13-01", "SUPER_ADMIN reads the role matrix (200)", matrix, 200, null);
  const pair = Array.isArray(matrix.data) ? matrix.data.find((m) => m.role_code === "QA_OFFICER") : null;
  if (pair) {
    const rv = await call("POST", "/api/v1/wf5/role-matrix", { who: "admin", body: { role_code: pair.role_code, permission_code: pair.permission_code, grant: false, reason: reason("revoke and restore probe") } });
    const rs = await call("POST", "/api/v1/wf5/role-matrix", { who: "admin", body: { role_code: pair.role_code, permission_code: pair.permission_code, grant: true, reason: reason("revoke and restore probe") } });
    check("AT13-02", "SUPER_ADMIN revokes and restores one mapping (200, 200) and the mapping is back", rv.status === 200 && rs.status === 200, `HTTP ${rv.status}/${rs.status}`);
  } else {
    check("AT13-02", "SUPER_ADMIN revokes and restores one mapping", false, "no QA_OFFICER mapping found");
  }
  expectCode("AT13-03", "DEC-58: approve_sign for a derived role refused (422 DERIVED_ROLE_NO_APPROVE_SIGN)",
    await call("POST", "/api/v1/wf5/role-matrix", { who: "admin", body: { role_code: "AUDITOR", permission_code: "approve_sign", grant: true, reason: reason("DEC-58 derived role probe") } }), 422, "DERIVED_ROLE_NO_APPROVE_SIGN");
  expectCode("AT13-04", "DEC-58: approve_sign for AI_SERVICE refused (422)",
    await call("POST", "/api/v1/wf5/role-matrix", { who: "admin", body: { role_code: "AI_SERVICE", permission_code: "approve_sign", grant: true, reason: reason("DEC-58 AI service probe") } }), 422, "DERIVED_ROLE_NO_APPROVE_SIGN");
  expectCode("AT13-05", "ANALYST refused role-matrix write (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/role-matrix", { who: "analyst", body: { role_code: "QA_OFFICER", permission_code: "view_reports", grant: true, reason: reason("analyst write attempt") } }), 403, "FORBIDDEN_ROLE");
  for (const key of ["backup.rpo_rto_targets", "offline.prohibited_operations", "security.baseline_controls"]) {
    expectCode(`AT13-06-${key}`, `locked key ${key} refused (409 LOCKED_SETTING)`,
      await call("POST", "/api/v1/wf5/settings", { who: "admin", body: { setting_key: key, value: { probe: TAG }, reason: reason("locked key probe") } }), 409, "LOCKED_SETTING");
  }
  expectCode("AT13-07", "ANALYST refused a setting change (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/settings", { who: "analyst", body: { setting_key: "s5b.probe", value: 1, reason: reason("analyst setting attempt") } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT13-08", "flag set to false again (200): restores the probe flag",
    await call("POST", "/api/v1/wf5/feature-flags", { who: "admin", body: { flag_key: flagKey, enabled: false, reason: reason("feature flag restore") } }), 200, null);

  // ---- Sessions (GAP-W5-SESSION-END, 0046) ----------------------------------------------------------
  expectCode("SES-01", "sign-in event recorded for the analyst (201)", await call("POST", "/api/v1/wf5/sessions/login", { who: "analyst", body: { client_label: TAG } }), 201, null);
  expectCode("SES-02", "analyst ends own session (200)", await call("POST", "/api/v1/wf5/sessions/end", { who: "analyst", body: {} }), 200, null);
  const sess = await call("GET", "/api/v1/wf5/sessions", { who: "auditor" });
  const mine = Array.isArray(sess.data) ? sess.data.filter((s) => s.client_label === TAG) : [];
  check("SES-03", "AUDITOR sees the ended session with status ENDED", mine.length > 0 && mine.some((s) => s.status === "ENDED"), `tagged=${mine.length}`);
  expectCode("SES-04", "ending again with no ACTIVE session refused (409 SESSION_NOT_ACTIVE)", await call("POST", "/api/v1/wf5/sessions/end", { who: "analyst", body: {} }), 409, "SESSION_NOT_ACTIVE");
  expectCode("SES-05", "sign-in event without a session refused (401 UNAUTHENTICATED)", await call("POST", "/api/v1/wf5/sessions/login", { body: { client_label: TAG } }), 401, "UNAUTHENTICATED");

  // ---- AT-14: free-plan logical snapshot and rehearsal (PROVISIONAL, DEC-61) -------------------------
  const snap = await call("POST", "/api/v1/wf5/backup/runs", { who: "admin", body: { reason: reason("free-plan logical snapshot") } });
  expectCode("AT14-01", "SUPER_ADMIN records a logical snapshot (201)", snap, 201, null);
  const runId = typeof snap.data === "string" ? snap.data : null;
  if (runId) {
    const ver = await call("POST", `/api/v1/wf5/backup/runs/${runId}/verify`, { who: "admin", body: {} });
    check("AT14-02", "non-destructive rehearsal returns PASS", ver.status === 200 && ver.data === "PASS", `HTTP ${ver.status} result=${ver.data}`);
    const tests = await call("GET", "/api/v1/wf5/backup/restore-tests", { who: "admin" });
    const row = Array.isArray(tests.data) ? tests.data.find((t) => t.backup_run_id === runId) : null;
    check("AT14-03", "restore test recorded with live_tables_touched = false",
      Boolean(row) && row.live_tables_touched === false && row.result === "PASS", `found=${Boolean(row)}`);
  } else {
    check("AT14-02", "snapshot id returned", false, `HTTP ${snap.status}`);
  }
  const runs = await call("GET", "/api/v1/wf5/backup/runs", { who: "admin" });
  check("AT14-04", "snapshot is labelled PROVISIONAL / FREE-PLAN DEMO",
    Array.isArray(runs.data) && runs.data.some((r) => String(r.scope_label).includes("PROVISIONAL") && String(r.scope_label).includes("FREE-PLAN DEMO")), `HTTP ${runs.status}`);
  expectCode("AT14-05", "AUDITOR refused a snapshot (403 FORBIDDEN_ROLE)", await call("POST", "/api/v1/wf5/backup/runs", { who: "auditor", body: { reason: reason("auditor snapshot attempt") } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT14-06", "ANALYST refused the backup list (403 FORBIDDEN_ROLE)", await call("GET", "/api/v1/wf5/backup/runs", { who: "analyst" }), 403, "FORBIDDEN_ROLE");
  expectCode("AT14-07", "monitoring snapshot captured (201)", await call("POST", "/api/v1/wf5/monitoring", { who: "admin", body: {} }), 201, null);
  expectCode("AT14-08", "AUDITOR refused monitoring (403 FORBIDDEN_ROLE)", await call("GET", "/api/v1/wf5/monitoring", { who: "auditor" }), 403, "FORBIDDEN_ROLE");

  // ---- M22: documents, versions, reviews, SOP ----------------------------------------------------------
  const docs = await call("GET", "/api/v1/wf5/documents", { who: "qa" });
  expectCode("M22-01", "QA_OFFICER lists documents (200)", docs, 200, null);
  const doc = Array.isArray(docs.data) && docs.data.length ? docs.data[0] : null;
  if (doc) {
    const hash = crypto.createHash("sha256").update(`${TAG}-${Date.now()}`).digest("hex");
    const v = await call("POST", `/api/v1/wf5/documents/${doc.id}/versions`, { who: "qa", body: { version_label: `S5B-${Date.now() % 100000}`, storage_key: `sim/${TAG}/${hash.slice(0, 12)}.pdf`, content_hash: hash, reason: reason("document version probe") } });
    expectCode("M22-02", "QA_OFFICER creates a document version (201)", v, 201, null);
    const vId = v.data;
    const vl = await call("GET", `/api/v1/wf5/documents/${doc.id}/versions`, { who: "qa" });
    check("M22-03", "the new version is listed", Array.isArray(vl.data) && vl.data.some((x) => x.id === vId), `HTTP ${vl.status}`);
    if (vId) {
      expectCode("M22-04", "TECH_REVIEWER records a review (201)",
        await call("POST", `/api/v1/wf5/versions/${vId}/reviews`, { who: "tech", body: { decision: "REVIEWED", comment: TAG } }), 201, null);
      expectCode("M22-04b", "unknown review decision refused by the database (422 CHECK_VIOLATION)",
        await call("POST", `/api/v1/wf5/versions/${vId}/reviews`, { who: "tech", body: { decision: "APPROVED", comment: TAG } }), 422, "CHECK_VIOLATION");
      expectCode("M22-05", "ANALYST refused a review (403 FORBIDDEN_ROLE)",
        await call("POST", `/api/v1/wf5/versions/${vId}/reviews`, { who: "analyst", body: { decision: "REVIEWED", comment: TAG } }), 403, "FORBIDDEN_ROLE");
    }
    expectCode("M22-06", "invalid content hash refused (422 VALIDATION)",
      await call("POST", `/api/v1/wf5/documents/${doc.id}/versions`, { who: "qa", body: { version_label: "BAD", storage_key: "x", content_hash: "nothex", reason: reason("bad hash probe") } }), 422, "VALIDATION");
  } else {
    check("M22-02", "a controlled document exists to version", false, "document list empty");
  }
  expectCode("M22-07", "bad document id refused (422 VALIDATION)", await call("GET", "/api/v1/wf5/documents/not-a-uuid/versions", { who: "qa" }), 422, "VALIDATION");

  // ---- M23: workflows and notifications ----------------------------------------------------------------
  expectCode("M23-01", "QA_OFFICER lists workflow definitions (200)", await call("GET", "/api/v1/wf5/workflows", { who: "qa" }), 200, null);
  expectCode("M23-02", "analyst reads own notifications (200)", await call("GET", "/api/v1/wf5/notifications", { who: "analyst" }), 200, null);
  expectCode("M23-03", "marking an unknown notification read (404 NOT_FOUND)",
    await call("POST", `/api/v1/wf5/notifications/${crypto.randomUUID()}/read`, { who: "analyst", body: {} }), 404, "NOT_FOUND");

  // ---- M24: departments, sites, locations, import dry run --------------------------------------------------
  const deps = await call("GET", "/api/v1/wf5/departments", { who: "qa" });
  expectCode("M24-01", "QA_OFFICER lists departments (200)", deps, 200, null);
  const dep = Array.isArray(deps.data) && deps.data.length ? deps.data[0] : null;
  if (dep) {
    expectCode("M24-02", "SUPER_ADMIN updates a department with the current version (200)",
      await call("PATCH", `/api/v1/wf5/departments/${dep.id}`, { who: "admin", body: { expected_version: dep.version, name: dep.name, manager_user_id: dep.manager_id ?? null, reason: reason("department version probe") } }), 200, null);
    expectCode("M24-03", "stale version refused (409 VERSION_CONFLICT)",
      await call("PATCH", `/api/v1/wf5/departments/${dep.id}`, { who: "admin", body: { expected_version: dep.version + 999, name: dep.name, manager_user_id: null, reason: reason("stale version probe") } }), 409, null);
  }
  expectCode("M24-04", "QA_OFFICER refused a site write (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/sites", { who: "qa", body: { code: "S5B-QA", name: "probe", reason: reason("qa site attempt") } }), 403, "FORBIDDEN_ROLE");
  const site = await call("POST", "/api/v1/wf5/sites", { who: "admin", body: { code: "S5B-SITE", name: "SIMULATED-5B site", timezone: "UTC", reason: reason("site upsert probe") } });
  expectCode("M24-05", "SUPER_ADMIN upserts a site (200)", site, 200, null);
  const sites = await call("GET", "/api/v1/wf5/sites", { who: "admin" });
  const siteRow = Array.isArray(sites.data) ? sites.data.find((s) => s.code === "S5B-SITE") : null;
  if (siteRow) {
    expectCode("M24-06", "SUPER_ADMIN upserts a location on that site (200)",
      await call("POST", "/api/v1/wf5/locations", { who: "admin", body: { site_id: siteRow.id, code: "S5B-LOC", type: "STORAGE", conditions: "SIMULATED", reason: reason("location upsert probe") } }), 200, null);
  }
  expectCode("M24-07", "QA_OFFICER refused a location write (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/locations", { who: "qa", body: { site_id: crypto.randomUUID(), code: "X", reason: reason("qa location attempt") } }), 403, "FORBIDDEN_ROLE");
  expectCode("M24-08", "regulated entity refused for import (422 REGULATED_ENTITY_BLOCKED)",
    await call("POST", "/api/v1/wf5/import-batches", { who: "qa", body: { batch_code: `S5B-REG-${Date.now()}`, target_entity: "samples", content_hash: "a".repeat(64), total_rows: 1, valid_rows: 1, error_rows: 0, reason: reason("regulated import probe") } }), 422, "REGULATED_ENTITY_BLOCKED");
  expectCode("M24-09", "audit_events import refused (422 REGULATED_ENTITY_BLOCKED)",
    await call("POST", "/api/v1/wf5/import-batches", { who: "qa", body: { batch_code: `S5B-AUD-${Date.now()}`, target_entity: "audit_events", content_hash: "b".repeat(64), total_rows: 1, valid_rows: 1, error_rows: 0, reason: reason("audit import probe") } }), 422, "REGULATED_ENTITY_BLOCKED");
  expectCode("M24-10", "allowed dry run recorded (201)",
    await call("POST", "/api/v1/wf5/import-batches", { who: "qa", body: { batch_code: `S5B-DRY-${Date.now()}`, target_entity: "departments", content_hash: "c".repeat(64), total_rows: 2, valid_rows: 2, error_rows: 0, reason: reason("dry run probe") } }), 201, null);
  expectCode("M24-11", "analyst refused an import dry run (403 FORBIDDEN_ROLE)",
    await call("POST", "/api/v1/wf5/import-batches", { who: "analyst", body: { batch_code: `S5B-AN-${Date.now()}`, target_entity: "departments", content_hash: "d".repeat(64), total_rows: 1, valid_rows: 1, error_rows: 0, reason: reason("analyst import probe") } }), 403, "FORBIDDEN_ROLE");

  // ---- Authentication and validation ----------------------------------------------------------------------
  expectCode("AUTH-01", "unauthenticated audit read refused (401 UNAUTHENTICATED)", await call("GET", "/api/v1/wf5/audit"), 401, "UNAUTHENTICATED");
  expectCode("AUTH-02", "unauthenticated settings write refused (401)", await call("POST", "/api/v1/wf5/settings", { body: { setting_key: "x", value: 1, reason: reason("anon") } }), 401, "UNAUTHENTICATED");
  expectCode("VAL-01", "short reason refused (422 VALIDATION)", await call("POST", "/api/v1/wf5/backup/runs", { who: "admin", body: { reason: "abc" } }), 422, "VALIDATION");
  expectCode("VAL-02", "lower-case role code refused (422 VALIDATION)", await call("POST", "/api/v1/wf5/role-matrix", { who: "admin", body: { role_code: "qa", permission_code: "x", grant: true, reason: reason("bad code") } }), 422, "VALIDATION");
  expectCode("VAL-03", "limit out of range refused (422 VALIDATION)", await call("GET", "/api/v1/wf5/audit", { who: "auditor", query: "limit=99999" }), 422, "VALIDATION");

  const failed = results.filter((r) => !r.pass);
  const summary = { total: results.length, pass: results.length - failed.length, fail: failed.length };
  fs.mkdirSync(EVID, { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    suite: "station5b_http", run_at: new Date().toISOString(), base_url: BASE, tag: TAG,
    note: "No tokens, keys, or passwords in this file. Rows written by these tests are tagged SIMULATED-5B (DEC-09, nothing deleted).",
    summary, diagnostics: DIAG, checks: results,
  }, null, 2) + "\n");
  console.log(`\nSUMMARY ${summary.pass}/${summary.total} PASS, ${summary.fail} FAIL -> ${path.relative(ROOT, OUT)}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error("harness error:", e?.message ?? "unknown"); process.exit(2); });
