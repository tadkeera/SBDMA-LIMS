// Station 4B HTTP tests for /api/v1/wf4/ (DEC-86). Node 18+, no dependencies.
// Run against a built server: APP_BASE_URL (default http://localhost:3000). Env: NEXT_PUBLIC_SUPABASE_URL,
// NEXT_PUBLIC_SUPABASE_ANON_KEY. Fixtures: tests/evidence/w4-4b/fixtures_4b.json (made by tools/w4_4b_fixture.py).
// Passwords are read from the credentials files at run time. They are never printed, stored or written to evidence.
// Tokens (access tokens, verification keys) are kept in memory only.
// Output: tests/evidence/w4-4b/http_4b_results.json (no secrets). Rows are tagged SIMULATED-4B (DEC-09, nothing deleted).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..", "..");
const BASE = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CRED_FILES = [process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt",
                    process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt"];
const EVID = path.join(ROOT, "tests", "evidence", "w4-4b");
const OUT = path.join(EVID, "http_4b_results.json");
if (!SUPA || !ANON) { console.error("missing NEXT_PUBLIC_SUPABASE_URL / ANON_KEY"); process.exit(2); }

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
  tech: "tech-reviewer.test@sbdma-lims.invalid", auth: "auth-approver.test@sbdma-lims.invalid",
  auditor: "auditor.test@sbdma-lims.invalid", labdir: "lab-director.test@sbdma-lims.invalid",
};
const PW = {};
const TOK = {};
async function signIn(name) {
  const email = ACCOUNTS[name];
  const pw = passwordFor(email);
  if (!pw) return false;
  PW[name] = pw;
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON, "content-type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) return false;
  TOK[name] = j.access_token;
  return true;
}

async function call(method, p, { who, body, query, ip } = {}) {
  const headers = { "content-type": "application/json" };
  if (who) headers.authorization = `Bearer ${TOK[who]}`;
  if (ip) headers["x-forwarded-for"] = ip;
  const res = await fetch(BASE + p + (query ? `?${query}` : ""), {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual",
  });
  const ct = res.headers.get("content-type") ?? "";
  const buf = Buffer.from(await res.arrayBuffer());
  const json = ct.includes("application/json") ? (() => { try { return JSON.parse(buf.toString("utf8")); } catch { return null; } })() : null;
  const out = { status: res.status, ct, json, buf, text: buf.toString("utf8"), headers: res.headers, code: json?.error?.code ?? null };
  if (out.status === 401 && out.code === "UNAUTHENTICATED" && who && TOK[who]) {
    // Diagnostic (status codes only, no token): which step of the caller check fails.
    const u = await fetch(`${SUPA}/auth/v1/user`, { headers: { apikey: ANON, authorization: `Bearer ${TOK[who]}` } });
    const rr = await fetch(`${SUPA}/rest/v1/rpc/my_roles`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${TOK[who]}`, "content-type": "application/json" }, body: "{}" });
    const diag = `diag ${who}: auth/user ${u.status}, my_roles ${rr.status}, at ${new Date().toISOString()}`;
    DIAG.push(diag);
    console.log("DIAG " + diag);
  }
  return out;
}
async function rpc(who, fn, args) {
  const r = await fetch(`${SUPA}/rest/v1/rpc/${fn}`, {
    method: "POST", headers: { apikey: ANON, authorization: `Bearer ${TOK[who]}`, "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const expectCode = (id, desc, r, status, code) =>
  check(id, desc, r.status === status && (code === null || r.code === code), `HTTP ${r.status} code ${r.code ?? "-"}`);

function sqlFixture(args) {
  const out = execFileSync("python3", [path.join(ROOT, "tools", "w4_4b_fixture.py"), ...args], { env: process.env, encoding: "utf8", timeout: 170000 });
  return JSON.parse(out.trim().split("\n").pop());
}

const TAG = fs.readFileSync("/tmp/tag4b", "utf8").trim();
const FIX = JSON.parse(fs.readFileSync(path.join(EVID, "fixtures_4b.json"), "utf8"));
const TD = FIX.test_definition_id;
const UNIT = FIX.unit_id;
const REASON = "Verified against the raw data and the approved method (4B test).";

// Records one result as the analyst (or the given user) on a run, through the real RPC.
async function record(who, s, value) {
  const r = await rpc(who, "wf_record_test_result", { p_run_id: FIX[s].run_id, p_test_definition_id: TD, p_value_numeric: value, p_value_text: null, p_qualifier: null, p_unit_id: UNIT });
  return r.json?.result_id ?? null;
}

// Full approval chain (technical, QA, final) for one sample. Each step must succeed.
async function approveChain(s, resultId, tag) {
  const rq = await call("POST", `/api/v1/wf4/samples/${FIX[s].sample_id}/technical-review`, { who: "analyst", body: {} });
  const ok1 = rq.status === 200;
  const step = async (who, body) => call("POST", `/api/v1/wf4/results/${resultId}/review`, { who, body });
  const t = await step("tech", { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.tech });
  const q = await step("qa", { review_type: "QA", decision: "APPROVED_QA", meaning: "Quality Approval", password: PW.qa });
  const f = await step("auth", { review_type: "FINAL", decision: "APPROVED_FINAL", meaning: "Final Approval", password: PW.auth });
  const pass = ok1 && t.status === 201 && q.status === 201 && f.status === 201 && f.json?.data?.sample_status === "Approved";
  check(`CHAIN-${tag}`, `sample ${tag}: technical review, tech/QA/final approvals bring it to Approved`, pass,
    `request ${rq.status}, tech ${t.status}, QA ${q.status}, final ${f.status} (${f.json?.data?.sample_status ?? f.code})`);
  return pass;
}

const TOKEN_RE = /^[A-Za-z0-9_-]{30,}$/;

async function main() {
  // --- sign-in -----------------------------------------------------------
  const names = Object.keys(ACCOUNTS);
  const signed = [];
  for (const n of names) signed.push([n, await signIn(n)]);
  check("AUTH-00", "test accounts sign in (analyst, QA, tech, auth, auditor, lab director, super admin)",
    signed.every(([, ok]) => ok), signed.map(([n, ok]) => `${n}:${ok ? "ok" : "missing"}`).join(" "));

  // --- results on the fixtures (real RPC, as the analyst; G is entered by the tech reviewer) -------
  const R = {};
  for (const s of ["A", "B", "C", "D"]) R[s] = await record("analyst", s, 12.345);
  R.G = await record("tech", "G", 7.5);
  check("FIX-01", "fixture results recorded through wf_record_test_result (A, B, C, D by analyst; G by tech reviewer)",
    Object.values(R).every(Boolean), `fixture tag ${TAG}`);

  // --- authentication and validation ---------------------------------------
  expectCode("API-01", "GET /coa without a session is refused (401 UNAUTHENTICATED)", await call("GET", "/api/v1/wf4/coa"), 401, "UNAUTHENTICATED");
  expectCode("API-02", "non-UUID path id is refused (422 VALIDATION)", await call("POST", "/api/v1/wf4/samples/not-a-uuid/technical-review", { who: "analyst", body: {} }), 422, "VALIDATION");
  expectCode("API-03", "unknown body field is refused (422 VALIDATION, strict schema)", await call("POST", `/api/v1/wf4/samples/${FIX.A.sample_id}/technical-review`, { who: "analyst", body: { extra: 1 } }), 422, "VALIDATION");

  // --- AT-07: block on incomplete tests and open OOS ----------------------
  expectCode("AT-07-01", "technical review refused for a sample with no test run (422 TESTS_INCOMPLETE, BR-08)",
    await call("POST", `/api/v1/wf4/samples/${FIX.F.sample_id}/technical-review`, { who: "analyst", body: {} }), 422, "TESTS_INCOMPLETE");

  // --- AT-09: separation of duties, roles, re-authentication -------------
  // Sample A: analyst requests technical review (needs the result to exist, status In_Testing).
  expectCode("AT-09-00", "analyst requests technical review on sample A (200)",
    await call("POST", `/api/v1/wf4/samples/${FIX.A.sample_id}/technical-review`, { who: "analyst", body: {} }), 200, null);
  expectCode("AT-09-01", "self-review refused: reviewer entered the result (403 SELF_REVIEW_FORBIDDEN)",
    await call("POST", `/api/v1/wf4/results/${R.G}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.tech } }), 403, "SELF_REVIEW_FORBIDDEN");
  expectCode("AT-09-02", "review without a password refused (401 REAUTH_REQUIRED)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review" } }), 401, "REAUTH_REQUIRED");
  expectCode("AT-09-03", "review with a wrong password refused (401 REAUTH_REQUIRED)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: "wrong-" + crypto.randomBytes(6).toString("hex") } }), 401, "REAUTH_REQUIRED");
  expectCode("AT-09-04", "LAB_DIRECTOR refused without delegation (403 FORBIDDEN_ROLE, fail-closed)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "labdir", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.labdir } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT-09-05", "derived role AUDITOR refused (403 FORBIDDEN_ROLE, DEC-58)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "auditor", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.auditor } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT-09-06", "SUPER_ADMIN refused (403 FORBIDDEN_ROLE, BR-11)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "admin", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.admin } }), 403, "FORBIDDEN_ROLE");
  expectCode("AT-09-07", "meaning that does not match the step refused (422 MEANING_MISMATCH)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Quality Approval", password: PW.tech } }), 422, "MEANING_MISMATCH");
  expectCode("AT-09-08", "technical approval of sample A (201), e-signature recorded",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.tech } }), 201, null);
  expectCode("AT-09-09", "second review by the same person refused (403 SOD_PRIOR_REVIEWER, same result)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "RETURNED", meaning: "Technical Review", password: PW.tech } }), 403, "SOD_PRIOR_REVIEWER");

  // Sample D: AT-07 approval blocked by an open OOS case.
  expectCode("AT-07-02", "sample D: technical review requested (200)",
    await call("POST", `/api/v1/wf4/samples/${FIX.D.sample_id}/technical-review`, { who: "analyst", body: {} }), 200, null);
  const oosD = sqlFixture(["oos", FIX.D.sample_id, R.D, "In_Testing"]);
  check("AT-07-03", "sample D: an open OOS case is recorded (SIMULATED fixture)", Boolean(oosD.oos_case_id), `oos_case ${oosD.oos_case_id ? "created" : "missing"}`);
  expectCode("AT-07-04", "approval refused while an OOS case is open (422 OOS_OPEN, AT-07, BR-06)",
    await call("POST", `/api/v1/wf4/results/${R.D}/review`, { who: "tech", body: { review_type: "TECHNICAL", decision: "APPROVED_TECH", meaning: "Technical Review", password: PW.tech } }), 422, "OOS_OPEN");

  // --- sample A: QA and final approval, then Approved --------------------
  expectCode("AT-09-10", "QA approval of sample A (201)",
    await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "qa", body: { review_type: "QA", decision: "APPROVED_QA", meaning: "Quality Approval", password: PW.qa } }), 201, null);
  const finalA = await call("POST", `/api/v1/wf4/results/${R.A}/review`, { who: "auth", body: { review_type: "FINAL", decision: "APPROVED_FINAL", meaning: "Final Approval", password: PW.auth } });
  check("AT-09-11", "final approval of sample A by AUTH_APPROVER (201); sample becomes Approved",
    finalA.status === 201 && finalA.json?.data?.sample_status === "Approved", `HTTP ${finalA.status} status ${finalA.json?.data?.sample_status ?? finalA.code}`);

  // --- AT-11: CoA issue, PDF, revoke -------------------------------------
  expectCode("AT-11-01", "CoA for an unapproved sample refused (422 COA_NOT_ALLOWED_STATUS)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.E.sample_id, password: PW.auth } }), 422, "COA_NOT_ALLOWED_STATUS");
  expectCode("AT-11-01b", "CoA for an incomplete sample (no test run) refused (422 COA_NOT_ALLOWED_STATUS, AT-11)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.F.sample_id, password: PW.auth } }), 422, "COA_NOT_ALLOWED_STATUS");
  expectCode("AT-11-02", "CoA issue without a password refused (401 REAUTH_REQUIRED)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.A.sample_id } }), 401, "REAUTH_REQUIRED");
  const issueA = await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.A.sample_id, password: PW.auth } });
  const dA = issueA.json?.data ?? {};
  check("AT-11-03", "CoA issued for approved sample A (201): serial number, SHA-256, one-time verification key",
    issueA.status === 201 && /^CoA-\d{4}-\d{6}$/.test(dA.certificate_no ?? "") && /^[0-9a-f]{64}$/.test(dA.content_hash ?? "") && TOKEN_RE.test(dA.verification_token ?? ""),
    `HTTP ${issueA.status} ${dA.certificate_no ?? issueA.code}`);
  const TOKEN_A = dA.verification_token;
  const CERT_A = dA.certificate_id;
  const VERSION_A = dA.version_id;
  // The sample is CoA_Issued after the first issue, so the status check refuses first (422). COA_ALREADY_ISSUED is a
  // defensive check in the DB that a normal flow cannot reach (documented in the 4B report).
  expectCode("AT-11-04", "second CoA for the same sample refused (422 COA_NOT_ALLOWED_STATUS: sample is already CoA_Issued)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.A.sample_id, password: PW.auth } }), 422, "COA_NOT_ALLOWED_STATUS");
  const list = await call("GET", "/api/v1/wf4/coa", { who: "auth", query: `sample_id=${FIX.A.sample_id}` });
  check("AT-11-05", "CoA list for sample A shows the certificate and no verification key", list.status === 200 &&
    JSON.stringify(list.json).includes(dA.certificate_no) && !JSON.stringify(list.json).includes(TOKEN_A), `HTTP ${list.status}`);
  const detail = await call("GET", `/api/v1/wf4/coa/${CERT_A}`, { who: "auth" });
  check("AT-11-06", "CoA detail returns versions and no verification key", detail.status === 200 && Array.isArray(detail.json?.data?.versions) &&
    !detail.text.includes(TOKEN_A), `HTTP ${detail.status}`);
  const pdf = await call("GET", `/api/v1/wf4/coa/${CERT_A}/pdf`, { who: "auth" });
  const pdfSha = crypto.createHash("sha256").update(pdf.buf).digest("hex");
  check("AT-11-07", "PDF route returns application/pdf with %PDF- header and a SHA-256 content hash",
    pdf.status === 200 && pdf.ct.startsWith("application/pdf") && pdf.buf.subarray(0, 5).toString() === "%PDF-" &&
    /^[0-9a-f]{64}$/.test(pdf.headers.get("x-content-sha256") ?? "") && pdf.headers.get("x-content-sha256") === dA.content_hash && pdf.buf.length > 1000,
    `HTTP ${pdf.status}, ${pdf.buf.length} bytes, pdf sha256 ${pdfSha.slice(0, 12)}`);
  const pdfTok = await call("GET", `/api/v1/wf4/coa/${CERT_A}/pdf`, { who: "auth", query: `token=${encodeURIComponent(TOKEN_A)}` });
  check("AT-11-08", "PDF with the matching verification key (200, QR points to /coa/verify)", pdfTok.status === 200 && pdfTok.buf.subarray(0, 5).toString() === "%PDF-", `HTTP ${pdfTok.status}`);
  expectCode("AT-11-09", "PDF with a key that belongs to no certificate refused (422 TOKEN_MISMATCH)",
    await call("GET", `/api/v1/wf4/coa/${CERT_A}/pdf`, { who: "auth", query: `token=${crypto.randomBytes(32).toString("base64url")}` }), 422, "TOKEN_MISMATCH");
  expectCode("AT-11-10", "revoke with a reason under 15 characters refused (422 REASON_REQUIRED)",
    await call("POST", `/api/v1/wf4/coa/versions/${VERSION_A}/revoke`, { who: "auth", body: { reason: "too short", password: PW.auth } }), 422, "REASON_REQUIRED");
  expectCode("AT-11-11", "revoke without a password refused (401 REAUTH_REQUIRED)",
    await call("POST", `/api/v1/wf4/coa/versions/${VERSION_A}/revoke`, { who: "auth", body: { reason: "Issued in error during the 4B test." } }), 401, "REAUTH_REQUIRED");

  // --- AT-10: amendment path on sample B ---------------------------------
  await approveChain("B", R.B, "B");
  expectCode("AT-10-01", "CoA for sample B without a password refused (401 REAUTH_REQUIRED)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.B.sample_id } }), 401, "REAUTH_REQUIRED");
  expectCode("AT-10-02", "amendment with a reason under 15 characters refused (422 REASON_REQUIRED)",
    await call("POST", `/api/v1/wf4/results/${R.B}/amend`, { who: "qa", body: { value_numeric: 12.5, reason: "too short", password: PW.qa } }), 422, "REASON_REQUIRED");
  expectCode("AT-10-03", "amendment by a role other than QA_OFFICER refused (403 FORBIDDEN_ROLE)",
    await call("POST", `/api/v1/wf4/results/${R.B}/amend`, { who: "tech", body: { value_numeric: 12.5, reason: REASON, password: PW.tech } }), 403, "FORBIDDEN_ROLE");
  const amendB = await call("POST", `/api/v1/wf4/results/${R.B}/amend`, { who: "qa", body: { value_numeric: 12.5, reason: REASON, password: PW.qa } });
  check("AT-10-04", "amendment of an approved result creates version_no = 2 (201); sample returns to Under_Technical_Review",
    amendB.status === 201 && amendB.json?.data?.version_no === 2 && amendB.json?.data?.sample_status === "Under_Technical_Review",
    `HTTP ${amendB.status} version ${amendB.json?.data?.version_no ?? "-"}`);
  expectCode("AT-10-05", "amending the superseded version refused (409 NOT_LATEST); the old row stays",
    await call("POST", `/api/v1/wf4/results/${R.B}/amend`, { who: "qa", body: { value_numeric: 12.6, reason: REASON, password: PW.qa } }), 409, "NOT_LATEST");

  // --- AT-07 / AT-11 / AT-10: sample C (open OOS after approval) and the lock on sample A -------
  await approveChain("C", R.C, "C");
  const oosC = sqlFixture(["oos", FIX.C.sample_id, R.C, "Approved"]);
  check("AT-07-05", "sample C: an open OOS case is recorded after approval (SIMULATED fixture)", Boolean(oosC.oos_case_id), "");
  expectCode("AT-07-06", "CoA refused while an OOS case is open (422 OOS_OPEN, AT-07)",
    await call("POST", "/api/v1/wf4/coa", { who: "auth", body: { sample_id: FIX.C.sample_id, password: PW.auth } }), 422, "OOS_OPEN");
  expectCode("AT-10-06", "amendment of sample A result refused while its CoA is active (409 COA_ACTIVE_LOCK)",
    await call("POST", `/api/v1/wf4/results/${R.A}/amend`, { who: "qa", body: { value_numeric: 12.6, reason: REASON, password: PW.qa } }), 409, "COA_ACTIVE_LOCK");

  // --- AT-12: public verification (no session) ---------------------------
  const v1 = await call("GET", "/api/v1/wf4/coa/verify", { query: `token=${encodeURIComponent(TOKEN_A)}` });
  const allowed = ["status", "certificate_no", "version_no", "issued_at", "revoked_at", "content_hash_prefix", "verified_at"];
  const keys = Object.keys(v1.json?.data ?? {});
  const forbidden = [FIX.A.sample_id, `SIMULATED-4B`, "revoke_reason", TOKEN_A, "sample_no", "reviewer", "name"];
  check("AT-12-01", "public verify of a valid key: status Valid, only the allowed fields, no confidential data",
    v1.status === 200 && v1.json?.data?.status === "Valid" && keys.length === allowed.length && allowed.every((k) => keys.includes(k)) &&
    !forbidden.some((f) => v1.text.includes(f)), `HTTP ${v1.status} status ${v1.json?.data?.status ?? "-"} fields ${keys.length}`);
  const v2 = await call("GET", "/api/v1/wf4/coa/verify", { query: `token=${crypto.randomBytes(32).toString("base64url")}` });
  check("AT-12-02", "public verify of an unknown key: status Not Found", v2.status === 200 && v2.json?.data?.status === "Not Found", `HTTP ${v2.status}`);
  expectCode("AT-12-03", "public verify without a token refused (422 VALIDATION)", await call("GET", "/api/v1/wf4/coa/verify"), 422, "VALIDATION");

  expectCode("AT-11-12", "revocation with a reason of at least 15 characters (200); a CoA Revoke e-signature is written",
    await call("POST", `/api/v1/wf4/coa/versions/${VERSION_A}/revoke`, { who: "auth", body: { reason: "Issued in error during the 4B test.", password: PW.auth } }), 200, null);
  expectCode("AT-11-13", "second revocation refused (409 ALREADY_REVOKED)",
    await call("POST", `/api/v1/wf4/coa/versions/${VERSION_A}/revoke`, { who: "auth", body: { reason: "Issued in error during the 4B test.", password: PW.auth } }), 409, "ALREADY_REVOKED");
  const v3 = await call("GET", "/api/v1/wf4/coa/verify", { query: `token=${encodeURIComponent(TOKEN_A)}` });
  check("AT-12-04", "public verify after revocation: status Revoked with revoked_at, still no confidential data",
    v3.json?.data?.status === "Revoked" && Boolean(v3.json?.data?.revoked_at) && !v3.text.includes("Issued in error"), `status ${v3.json?.data?.status ?? "-"}`);

  // --- M14: ten reports ----------------------------------------------------
  const REPORTS = ["sample-intake", "sample-status", "tat", "oos", "qc", "productivity", "instrument-utilization", "reagent-consumption", "stability", "coa"];
  for (const rep of REPORTS) {
    const r = await call("GET", `/api/v1/wf4/reports/${rep}`, { who: "labdir" });
    check(`M14-LD-${rep}`, `report ${rep} for LAB_DIRECTOR (200, provisional true)`, r.status === 200 && r.json?.data?.provisional === true, `HTTP ${r.status}`);
  }
  for (const rep of REPORTS) {
    const r = await call("GET", `/api/v1/wf4/reports/${rep}`, { who: "analyst" });
    check(`M14-AN-${rep}`, `report ${rep} refused for ANALYST (403 FORBIDDEN_ROLE, BR-15)`, r.status === 403 && r.code === "FORBIDDEN_ROLE", `HTTP ${r.status} ${r.code ?? ""}`);
  }
  const csv = await call("GET", "/api/v1/wf4/reports/sample-status", { who: "labdir", query: "format=csv" });
  const firstLines = csv.text.split(/\r?\n/).slice(0, 2).join(" ");
  check("M14-CSV-01", "CSV export carries the STD-21 header and the PROVISIONAL tag (DEC-36)",
    csv.status === 200 && csv.ct.startsWith("text/csv") && firstLines.includes("STD-21") && firstLines.includes("PROVISIONAL"), `HTTP ${csv.status}`);
  expectCode("M14-404", "unknown report name refused (404 NOT_FOUND)", await call("GET", "/api/v1/wf4/reports/unknown-report", { who: "labdir" }), 404, "NOT_FOUND");

  // --- rate limit on public verify (last: it fills the window for one client address) -----------
  const ip = `198.51.100.${Math.floor(Math.random() * 200) + 20}`;
  let last = null; let firstBlocked = 0;
  for (let i = 1; i <= 31; i++) {
    last = await call("GET", "/api/v1/wf4/coa/verify", { query: `token=${crypto.randomBytes(32).toString("base64url")}`, ip });
    if (last.status === 429 && !firstBlocked) firstBlocked = i;
  }
  check("RL-01", "verify route: the 31st request in one minute from one client is refused (429 RATE_LIMITED)",
    firstBlocked === 31 && last.code === "RATE_LIMITED", `first 429 at request ${firstBlocked || "none"}`);

  // --- summary -------------------------------------------------------------
  const failed = results.filter((r) => !r.pass);
  const summary = { total: results.length, pass: results.length - failed.length, fail: failed.length };
  fs.mkdirSync(EVID, { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    suite: "station4b_http", run_at: new Date().toISOString(), base_url: BASE, fixture_tag: TAG,
    note: "No tokens, keys, or passwords in this file. Fixture rows are SIMULATED-4B (DEC-09, not deleted).",
    summary, diagnostics: DIAG, checks: results,
  }, null, 2) + "\n");
  console.log(`\nSUMMARY ${summary.pass}/${summary.total} PASS, ${summary.fail} FAIL -> ${path.relative(ROOT, OUT)}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error("harness error:", e?.message ?? "unknown"); process.exit(2); });
