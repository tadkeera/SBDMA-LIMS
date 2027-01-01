// SIMULATED-6B: HTTP acceptance tests for the Wave 6 station 6B API (/api/v1/wf6, DEC-105).
// Calls the running app with real sessions (demo and test accounts) and checks roles, SoD, SHA-256, AI refusals,
// offline-blocked operations and the no-leak rule. Passwords are read from the credential files and never printed.
// Env: APP_BASE_URL (default http://localhost:3000), NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
// DEMO_CREDENTIALS_FILE, TEST_CREDENTIALS_FILE. Output: tests/evidence/w6-6b/http_6b.{json,log}.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, "../evidence/w6-6b");
const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DEMO = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const TEST = process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt";
if (!SUPA || !ANON) { console.error("missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY"); process.exit(2); }

const results = [];
const log = [];
const say = (s) => { log.push(s); console.log(s); };
function check(id, name, pass, detail = "") {
  results.push({ id, name, pass: !!pass, detail: String(detail).slice(0, 240) });
  say(`${pass ? "PASS" : "FAIL"} ${id} ${name}${detail ? " | " + String(detail).slice(0, 160) : ""}`);
}

function credsFor(email) {
  for (const file of [DEMO, TEST]) {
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
  return (await r.json()).access_token ?? null;
}

async function call(method, route, { token, body, raw, base = "/api/v1/wf6" } = {}) {
  const headers = { "x-correlation-id": crypto.randomUUID() };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";
  const payload = raw !== undefined ? raw : (body === undefined ? undefined : JSON.stringify(body));
  const r = await fetch(BASE + base + route, { method, headers, body: payload });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch { j = null; }
  return { status: r.status, j, text };
}
const codeOf = (res) => res.j?.error?.code ?? null;
const dataOf = (res) => res.j?.data;
const RAW = /ERROR:|SQLSTATE|DETAIL:|violates|relation "|syntax error|pg_catalog|new row for relation|permission denied for/i;

const stamp = Date.now().toString(36);
const accounts = {
  admin: "demo.admin@example.com", qa: "demo.qa@example.com", analyst: "demo.analyst@example.com",
  auditor: "auditor.test@sbdma-lims.invalid", labdir: "lab-director.test@sbdma-lims.invalid",
};
const T = {};
for (const [k, email] of Object.entries(accounts)) T[k] = await signIn(email);

say(`SIMULATED-6B HTTP run | base ${BASE} | started ${new Date().toISOString()}`);
for (const [k, v] of Object.entries(T)) say(`session ${k}: ${v ? "signed in" : "NOT AVAILABLE"}`);
if (!T.qa || !T.analyst || !T.admin) { say("required demo sessions missing; stopping"); process.exit(2); }

// ---- A. authentication ------------------------------------------------------------------------------------------
{
  const r = await call("GET", "/regulatory/sources");
  check("6B-A1", "no token on a read gives 401", r.status === 401, `status ${r.status}`);
  const w = await call("POST", "/regulatory/sources", { body: { code: "X", name: "X", source_type: "X" } });
  check("6B-A2", "no token on a write gives 401, never 200", w.status === 401, `status ${w.status}`);
}

// Owner of a validation project is optional (validation_projects.owner_id is nullable with FK to users).
const ownerId = null;

// ---- B. role gating (403) and reads (200) ------------------------------------------------------------------------
{
  const r = await call("POST", "/regulatory/sources", { token: T.analyst, body: { code: `AN-${stamp}`, name: "x", source_type: "STANDARD" } });
  check("6B-B1", "ANALYST cannot create a regulatory source (403 FORBIDDEN_ROLE)", r.status === 403 && codeOf(r) === "FORBIDDEN_ROLE", `${r.status} ${codeOf(r)}`);
  const rr = await call("GET", "/resources/alerts", { token: T.analyst });
  check("6B-B2", "ANALYST cannot read resource alerts (403)", rr.status === 403, `status ${rr.status}`);
  const ra = await call("GET", "/resources/alerts", { token: T.qa });
  check("6B-B3", "QA_OFFICER can read resource alerts (200)", ra.status === 200 && ra.j?.ok === true, `status ${ra.status}`);
}
if (T.auditor) {
  const w = await call("POST", "/validation/projects", { token: T.auditor, body: { system_name: "x", scope: "x", environment: "x", owner_id: ownerId, status: "Planned" } });
  check("6B-B4", "AUDITOR write is refused (403), read-only on M21", w.status === 403, `${w.status} ${codeOf(w)}`);
  const rd = await call("GET", "/validation/projects", { token: T.auditor });
  check("6B-B5", "AUDITOR can read validation projects (200)", rd.status === 200, `status ${rd.status}`);
  const iw = await call("POST", "/offline/devices", { token: T.auditor, body: { device_fingerprint: `aud-${stamp}-fingerprint-0001` } });
  check("6B-B6", "AUDITOR cannot register an offline device (403)", iw.status === 403, `status ${iw.status}`);
} else {
  check("6B-B4", "AUDITOR account available", false, "test.auditor credential missing");
}

// ---- C. input validation (422) and SHA-256 ----------------------------------------------------------------------
{
  const r = await call("POST", "/validation/evidence", { token: T.qa, body: { test_id: "00000000-0000-0000-0000-000000000001", file_id: "00000000-0000-0000-0000-000000000002", checksum: "not-a-sha256" } });
  check("6B-C1", "invalid SHA-256 is refused (422 VALIDATION)", r.status === 422 && codeOf(r) === "VALIDATION", `${r.status} ${codeOf(r)}`);
  const u = await call("POST", "/validation/tests", { token: T.qa, body: { phase: "IQ", protocol_ref: "P", test_case_id: "TC", expected: "e", status: "Planned", extra_field: 1 } });
  check("6B-C2", "unknown field is refused (strict schema, 422)", u.status === 422, `status ${u.status}`);
  const b = await call("POST", "/regulatory/sources", { token: T.qa, raw: "{not-json" });
  check("6B-C3", "malformed JSON gives 400 BAD_JSON, not 200", b.status === 400 && codeOf(b) === "BAD_JSON", `${b.status} ${codeOf(b)}`);
  const id = await call("POST", "/validation/documents/not-a-uuid/approve", { token: T.qa });
  check("6B-C4", "non-UUID path id gives 422", id.status === 422, `status ${id.status}`);
  const dep = await call("POST", "/ai/models", { token: T.qa, body: { provider: "EXTERNAL-VENDOR", model_name: `m-${stamp}`, deployment_type: "EXTERNAL", version_label: "1", data_policy_ref: "POL" } });
  check("6B-C5", "external AI deployment is refused (no external provider, 422)", dep.status === 422 && codeOf(dep) === "DEPLOYMENT_TYPE_NOT_ALLOWED", `${dep.status} ${codeOf(dep)}`);
}

// ---- D. M17 regulatory ------------------------------------------------------------------------------------------
let sourceId = null;
{
  const r = await call("POST", "/regulatory/sources", { token: T.qa, body: { code: `W6B-${stamp}`, name: "W6B source", publisher: null, source_type: "STANDARD", source_category: null } });
  sourceId = typeof dataOf(r) === "string" ? dataOf(r) : null;
  check("6B-D1", "QA creates a regulatory source (201)", r.status === 201 && sourceId, `${r.status} ${codeOf(r)}`);
  const list = await call("GET", "/regulatory/sources", { token: T.qa });
  check("6B-D2", "QA lists regulatory sources (200)", list.status === 200 && Array.isArray(dataOf(list)), `status ${list.status}`);
  if (sourceId) {
    const ed = await call("POST", "/regulatory/editions", { token: T.qa, body: { source_id: sourceId, edition_label: `ed-${stamp}`, publication_date: "2026-01-01", effective_from: "2026-02-01", access_status: "LOCAL", license_reference: null } });
    check("6B-D3", "QA creates a regulatory edition (201)", ed.status === 201, `${ed.status} ${codeOf(ed)}`);
    const edList = await call("GET", `/regulatory/editions?source_id=${sourceId}`, { token: T.qa });
    check("6B-D4", "editions list filtered by source (200)", edList.status === 200, `status ${edList.status}`);
  }
  const an = await call("GET", "/regulatory/editions", { token: T.analyst });
  check("6B-D5", "ANALYST cannot read editions (403)", an.status === 403, `status ${an.status}`);
}

// ---- E. M18 AI (ACL, blocked output, policy events, drafts, no auto-save) --------------------------------------
{
  const blocked = await call("POST", "/ai/output-requests", { token: T.qa, body: { action: "APPROVE" } });
  check("6B-E1", "AI output to APPROVE is blocked (403 AI_OUTPUT_BLOCKED, never 200)", blocked.status === 403 && codeOf(blocked) === "AI_OUTPUT_BLOCKED", `${blocked.status} ${codeOf(blocked)}`);
  const sign = await call("POST", "/ai/output-requests", { token: T.qa, body: { action: "SIGN" } });
  check("6B-E2", "AI output to SIGN is blocked (403)", sign.status === 403, `${sign.status} ${codeOf(sign)}`);
  const unk = await call("POST", "/ai/output-requests", { token: T.qa, body: { action: "SOMETHING_NEW" } });
  check("6B-E3", "unknown AI action is blocked (403), never 200", unk.status === 403, `${unk.status} ${codeOf(unk)}`);
  const ok = await call("POST", "/ai/output-requests", { token: T.qa, body: { action: "SEARCH" } });
  check("6B-E4", "advisory SEARCH is allowed (200 ALLOWED)", ok.status === 200 && dataOf(ok) === "ALLOWED", `${ok.status} ${JSON.stringify(dataOf(ok))}`);
  const pe = await call("GET", "/ai/policy-events", { token: T.qa });
  const peText = JSON.stringify(dataOf(pe) ?? []);
  check("6B-E5", "blocked attempts are logged in ai_policy_events (read via API)", pe.status === 200 && peText.includes("AI_OUTPUT_NOT_BINDING") && peText.includes("UNKNOWN_AI_ACTION"), `status ${pe.status}`);
  const peA = await call("GET", "/ai/policy-events", { token: T.analyst });
  check("6B-E6", "ANALYST cannot read the policy-event log (403)", peA.status === 403, `status ${peA.status}`);

  const s = await call("POST", "/ai/sessions", { token: T.analyst, body: { purpose: `W6B-${stamp}` } });
  const sessionId = typeof dataOf(s) === "string" ? dataOf(s) : null;
  check("6B-E7", "ANALYST starts an advisory session (201)", s.status === 201 && sessionId, `${s.status}`);
  if (sessionId) {
    const cross = await call("POST", `/ai/sessions/${sessionId}/questions`, { token: T.qa, body: { question: "calibration interval" } });
    check("6B-E8", "ACL: another user cannot ask in this session (409 SESSION_NOT_OWNED_OR_CLOSED)", cross.status === 409 && codeOf(cross) === "SESSION_NOT_OWNED_OR_CLOSED", `${cross.status} ${codeOf(cross)}`);
    const own = await call("POST", `/ai/sessions/${sessionId}/questions`, { token: T.analyst, body: { question: "calibration interval" } });
    const msgId = dataOf(own)?.message_id ?? null;
    check("6B-E9", "owner asks in own session (200, advisory answer)", own.status === 200 && msgId, `${own.status} ${dataOf(own)?.status}`);
    if (msgId) {
      const fb = await call("POST", `/ai/messages/${msgId}/feedback`, { token: T.qa, body: { rating: "USEFUL" } });
      check("6B-E10", "feedback on another user's assistant message is refused (403)", fb.status === 403, `${fb.status} ${codeOf(fb)}`);
    }
    const close = await call("POST", `/ai/sessions/${sessionId}/close`, { token: T.analyst });
    check("6B-E11", "owner closes session (200)", close.status === 200, `${close.status}`);
  }
  const draftDenied = await call("POST", "/ai/pdf-drafts", { token: T.analyst, body: { document_ref: `D-${stamp}`, payload: { note: "x" }, reason: "W6B denied draft" } });
  check("6B-E12", "ANALYST cannot save a PDF draft (403)", draftDenied.status === 403, `${draftDenied.status}`);
  const draft = await call("POST", "/ai/pdf-drafts", { token: T.qa, body: { document_ref: `D-${stamp}`, payload: { field: "value" }, reason: "W6B advisory draft" } });
  check("6B-E13", "QA saves an advisory draft only (201, pending human review)", draft.status === 201 && dataOf(draft)?.status === "DRAFT_SAVED_PENDING_HUMAN_REVIEW", `${draft.status} ${dataOf(draft)?.status}`);
  if (T.auditor) {
    const ins = await call("GET", "/ai/insights", { token: T.auditor });
    check("6B-E14", "insights are advisory and on the fly (200 GENERATED_ON_THE_FLY, binding=false)", ins.status === 200 && dataOf(ins)?.binding === false, `${ins.status}`);
  }
}

// ---- F. M20 offline: six blocked operations and audit rows ------------------------------------------------------
{
  const dev = await call("POST", "/offline/devices", { token: T.analyst, body: { device_fingerprint: `w6b-${stamp}-fingerprint-0001` } });
  const deviceId = typeof dataOf(dev) === "string" ? dataOf(dev) : null;
  check("6B-F1", "ANALYST registers an offline device (201)", dev.status === 201 && deviceId, `${dev.status} ${codeOf(dev)}`);
  const blockedOps = ["ESIGN", "APPROVE_RESULT", "ISSUE_COA", "CLOSE_OOS", "RBAC_CHANGE", "AUDIT_EXPORT"];
  if (deviceId) {
    let allRefused = true; const seen = [];
    for (const op of blockedOps) {
      const r = await call("POST", "/offline/queue", { token: T.analyst, body: {
        device_id: deviceId, entity_type: "SAMPLE", entity_id: `E-${stamp}`, operation: op,
        idempotency_key: `idem-${stamp}-${op}`, offline: true,
      } });
      const ok = r.status === 403 && codeOf(r) === "OFFLINE_OPERATION_PROHIBITED";
      allRefused = allRefused && ok; seen.push(`${op}:${r.status}`);
      if (r.status === 200 || r.status === 201) allRefused = false;
    }
    check("6B-F2", "all six offline-blocked operations are refused (403 OFFLINE_OPERATION_PROHIBITED, never 200)", allRefused, seen.join(" "));
    const hist = await call("GET", "/offline/history?limit=500", { token: T.qa });
    const hText = JSON.stringify(dataOf(hist) ?? []);
    const auditOk = hist.status === 200 && hText.includes("OFFLINE_OPERATION_PROHIBITED") && blockedOps.every((op) => hText.includes(op));
    check("6B-F3", "each blocked attempt keeps its audit row (read by QA via API from sync_audit_events)", auditOk, `history status ${hist.status}`);
    const hAn = await call("GET", "/offline/history?limit=500", { token: T.analyst });
    check("6B-F5", "ANALYST sees only own-device audit rows, not the gate rows (history is scoped)", hAn.status === 200 && !JSON.stringify(dataOf(hAn) ?? []).includes("OFFLINE_OPERATION_PROHIBITED"), `status ${hAn.status}`);
  }
  const r1 = await call("POST", "/offline/policies", { token: T.qa, body: { role_code: "ANALYST", operation: "RECORD_NOTE", data_class: "LOW_RISK", offline_mode: "READ_CACHE", max_age: 3600, wipe_on_logout: true } });
  check("6B-F4", "QA sets an offline policy rule (201)", r1.status === 201 || r1.status === 200, `${r1.status} ${codeOf(r1)}`);
}

// ---- G. M21 validation: SoD, roles, evidence, deviations -------------------------------------------------------
{
  let projectId = null, docId = null, reqId = null, riskId = null, testId = null, changeId = null;
  const p = await call("POST", "/validation/projects", { token: T.qa, body: { system_name: `W6B-${stamp}`, scope: "HTTP test", environment: "TEST", owner_id: ownerId, status: "Planned" } });
  projectId = typeof dataOf(p) === "string" ? dataOf(p) : null;
  check("6B-G1", "QA creates a validation project (200 uuid)", p.status === 200 && projectId, `${p.status} ${codeOf(p)}`);
  if (projectId) {
    // Non-VSR documents are approved by QA_OFFICER (0056 role rule), so the creator and approver are the same QA user here.
    const d = await call("POST", "/validation/documents", { token: T.qa, body: { project_id: projectId, doc_type: "URS", version_label: `v-${stamp}` } });
    docId = typeof dataOf(d) === "string" ? dataOf(d) : null;
    check("6B-G2", "QA_OFFICER saves a URS document (200)", d.status === 200 && docId, `${d.status} ${codeOf(d)}`);
    if (docId) {
      const da = await call("POST", `/validation/documents/${docId}/approve`, { token: T.qa });
      check("6B-G3", "SoD: creator cannot approve own document (403 SELF_APPROVAL_FORBIDDEN)", da.status === 403 && codeOf(da) === "SELF_APPROVAL_FORBIDDEN", `${da.status} ${codeOf(da)}`);
      const dl = await call("POST", `/validation/documents/${docId}/approve`, { token: T.labdir });
      check("6B-G3b", "LAB_DIRECTOR cannot approve a URS (403 FORBIDDEN_ROLE, role rule before SoD)", dl.status === 403 && codeOf(dl) === "FORBIDDEN_ROLE", `${dl.status} ${codeOf(dl)}`);
    }
    const rq = await call("POST", "/validation/requirements", { token: T.qa, body: { doc_id: docId, requirement_text: `Req ${stamp}`, risk_level: "HIGH", source_ref: null } });
    reqId = typeof dataOf(rq) === "string" ? dataOf(rq) : null;
    check("6B-G4", "QA adds a requirement (200)", rq.status === 200 && reqId, `${rq.status} ${codeOf(rq)}`);
  }
  if (reqId) {
    const rk = await call("POST", "/validation/risks", { token: T.qa, body: { requirement_id: reqId, hazard: "Data loss", severity: 3, probability: 2, detectability: 2, initial_class: "HIGH", mitigation: "Audit trail", required_test_level: "IQ_OQ", residual_class: "LOW" } });
    riskId = typeof dataOf(rk) === "string" ? dataOf(rk) : null;
    check("6B-G5", "QA saves a risk assessment (200)", rk.status === 200 && riskId, `${rk.status} ${codeOf(rk)}`);
    if (riskId) {
      const ra = await call("POST", `/validation/risks/${riskId}/approve`, { token: T.qa });
      check("6B-G6", "SoD: assessor cannot approve own risk (403 SELF_APPROVAL_FORBIDDEN)", ra.status === 403 && codeOf(ra) === "SELF_APPROVAL_FORBIDDEN", `${ra.status} ${codeOf(ra)}`);
    }
  }
  const sh = await call("POST", "/validation/evidence", { token: T.qa, body: { test_id: "00000000-0000-0000-0000-000000000001", file_id: "00000000-0000-0000-0000-000000000002", checksum: "g".repeat(64) } });
  check("6B-G7", "non-hex 64-char checksum is refused (422)", sh.status === 422, `${sh.status} ${codeOf(sh)}`);
  if (projectId) {
    const t = await call("POST", "/validation/tests", { token: T.qa, body: { phase: "IQ", protocol_ref: `IQ-${stamp}`, test_case_id: `TC-${stamp}`, expected: "Installed", actual: "Installed", status: "Pass" } });
    testId = typeof dataOf(t) === "string" ? dataOf(t) : null;
    check("6B-G8", "QA records an executed IQ test (200)", t.status === 200 && testId, `${t.status} ${codeOf(t)}`);
    if (testId) {
      const ta = await call("POST", `/validation/tests/${testId}/approve`, { token: T.qa });
      check("6B-G9", "SoD: executor cannot approve own test (403 SELF_APPROVAL_FORBIDDEN)", ta.status === 403 && codeOf(ta) === "SELF_APPROVAL_FORBIDDEN", `${ta.status} ${codeOf(ta)}`);
      const dv = await call("POST", "/validation/deviations", { token: T.qa, body: { project_id: projectId, test_id: testId, description: "Minor deviation", severity: "Minor", capa_id: null } });
      const devId = typeof dataOf(dv) === "string" ? dataOf(dv) : null;
      check("6B-G10", "QA records a deviation (201)", dv.status === 201 && devId, `${dv.status} ${codeOf(dv)}`);
      if (devId) {
        const dd = await call("POST", `/validation/deviations/${devId}/disposition`, { token: T.analyst, body: { disposition: "Accept with note" } });
        check("6B-G11", "ANALYST cannot disposition a deviation (403, QA_OFFICER only)", dd.status === 403, `${dd.status} ${codeOf(dd)}`);
      }
    }
  }
  const c = await call("POST", "/validation/changes", { token: T.qa, body: { title: `Change ${stamp}`, reason: "r", impact: "i", risk: "LOW" } });
  changeId = typeof dataOf(c) === "string" ? dataOf(c) : null;
  check("6B-G12", "QA submits a change control (201)", c.status === 201 && changeId, `${c.status} ${codeOf(c)}`);
  if (changeId) {
    const cd = await call("POST", `/validation/changes/${changeId}/decision`, { token: T.qa, body: { decision: "Approved" } });
    check("6B-G13", "SoD: requester cannot decide own change (403 SELF_APPROVAL_FORBIDDEN)", cd.status === 403 && codeOf(cd) === "SELF_APPROVAL_FORBIDDEN", `${cd.status} ${codeOf(cd)}`);
  }
  if (projectId) {
    const sm = await call("GET", `/validation/summary?project_id=${projectId}`, { token: T.qa });
    check("6B-G14", "validation summary for a project (200)", sm.status === 200, `${sm.status}`);
  }
  const tm = await call("GET", "/validation/trace-matrix", { token: T.qa });
  check("6B-G15", "traceability matrix readable by QA (200)", tm.status === 200, `${tm.status}`);
}

// ---- H. no leak of raw PostgreSQL text on any refusal ------------------------------------------------------------
{
  const probes = [
    ["POST", "/validation/documents/00000000-0000-0000-0000-000000000009/approve", T.analyst, undefined],
    ["POST", "/validation/tests/00000000-0000-0000-0000-000000000009/approve", T.analyst, undefined],
    ["POST", "/offline/devices/00000000-0000-0000-0000-000000000009/revoke", T.analyst, undefined],
    ["POST", "/ai/sessions/00000000-0000-0000-0000-000000000009/questions", T.qa, { question: "calibration interval" }],
  ];
  let leaks = 0; const detail = [];
  for (const [m, rt, tk, bd] of probes) {
    const r = await call(m, rt, { token: tk, body: bd });
    if (r.status < 400) { leaks += 0; detail.push(`${r.status}!`); }
    if (RAW.test(r.text)) leaks++;
    detail.push(`${r.status} ${codeOf(r)}`);
  }
  check("6B-H1", "refusals never contain raw PostgreSQL text and are never 200", leaks === 0 && detail.every((d) => !d.includes("!")), detail.join(" | "));
}

// ---- summary -----------------------------------------------------------------------------------------------------
const passed = results.filter((r) => r.pass).length;
const failed = results.length - passed;
say(`SUMMARY SIMULATED-6B: ${passed} PASS / ${failed} FAIL of ${results.length}`);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "http_6b.json"), JSON.stringify({ tag: "SIMULATED-6B", base: BASE, passed, failed, total: results.length, results }, null, 2));
fs.writeFileSync(path.join(OUT_DIR, "http_6b.log"), log.join("\n") + "\n");
process.exit(failed === 0 ? 0 : 1);
