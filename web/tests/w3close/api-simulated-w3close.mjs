// Wave 3 unified close (owner directive 2026-12-31): HTTP write cycle for the 3C-4 paths, tagged SIMULATED-W3CLOSE (DEC-09).
// Covers: reagent PATCH, reagent active toggles, reference-standard POST/PATCH/active, CoA register, SDS POST,
// standard-lot register, receipt (lot IN). Each step asserts an expected status. Negative cases are included.
// Credentials are read by a helper inside this script and never printed. Nothing is deleted.
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DEMO_CREDS = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const TEST_CREDS = process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt";
const OUT = path.resolve(here, "../../../tests/evidence/w3-close");
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
const TAG = "SIMULATED-W3CLOSE";

function credsFor(email) {
  for (const file of [DEMO_CREDS, TEST_CREDS]) {
    if (!fs.existsSync(file)) continue;
    const line = fs.readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(email + " / "));
    if (line) return line.slice(email.length + 3).split("   (")[0];
  }
  return null;
}
async function signIn(email) {
  const pw = credsFor(email);
  if (!pw) throw new Error("no credential for " + email);
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  if (!r.ok) throw new Error("sign-in failed for " + email + " status " + r.status);
  return (await r.json()).access_token;
}
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

const who = {
  inv: await signIn("inventory-officer.test@sbdma-lims.invalid"), // INVENTORY_OFFICER
  qa: await signIn("demo.qa@example.com"),                        // QA_OFFICER
  analyst: await signIn("demo.analyst@example.com"),              // ANALYST (no 3C-4 write)
};

async function call(role, method, route, body) {
  const r = await fetch(BASE + route, {
    method,
    headers: { Authorization: `Bearer ${who[role]}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* non-JSON */ }
  return { status: r.status, json, code: json?.error?.code ?? null, data: json?.data ?? null };
}

const log = [];
let fails = 0;
async function step(id, desc, role, method, route, body, expect, pick, expectCode) {
  const res = await call(role, method, route, body);
  let pass = Array.isArray(expect) ? expect.includes(res.status) : res.status === expect;
  if (expectCode) pass = pass && res.code === expectCode;
  if (!pass) fails++;
  const row = { id, desc, role, method, route, expect, expect_code: expectCode ?? null, status: res.status, code: res.code, pass };
  if (pick) row.picked = pick(res);
  log.push(row);
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${desc} -> ${res.status}${res.code ? " " + res.code : ""}`);
  return res;
}

const rnd = stamp.slice(-8);
const reagentCode = `SIMW3C-R-${rnd}`;
const stdCode = `SIMW3C-S-${rnd}`;

// --- Reagents (INVENTORY_OFFICER) ---
const rCreate = await step("W3C-01", "create reagent (INVENTORY_OFFICER)", "inv", "POST", "/api/v1/wf3/reagents",
  { code: reagentCode, name: `${TAG} reagent` }, [200, 201], (r) => ({ keys: Object.keys(r.data ?? {}) }));
const rId = typeof rCreate.data === "string" ? rCreate.data : rCreate.data?.id;
if (!rId) { console.error("no reagent id returned"); }
await step("W3C-02", "analyst cannot create reagent", "analyst", "POST", "/api/v1/wf3/reagents",
  { code: reagentCode + "-A", name: "x" }, 403, undefined, "FORBIDDEN_ROLE");
await step("W3C-03", "reagent PATCH with expected_version 1", "inv", "PATCH", `/api/v1/wf3/reagents/${rId}`,
  { name: `${TAG} reagent v2`, expected_version: 1 }, 200);
await step("W3C-04", "reagent PATCH with stale version is refused", "inv", "PATCH", `/api/v1/wf3/reagents/${rId}`,
  { name: "stale", expected_version: 1 }, 409, undefined, "VERSION_CONFLICT");
await step("W3C-05", "reagent disable while no lot", "inv", "POST", `/api/v1/wf3/reagents/${rId}/active`,
  { active: false, reason: `${TAG} disable test` }, 200);
await step("W3C-06", "reagent re-enable", "inv", "POST", `/api/v1/wf3/reagents/${rId}/active`,
  { active: true, reason: `${TAG} re-enable test` }, 200);

// --- Reference standards (INVENTORY_OFFICER or QA_OFFICER) ---
const sCreate = await step("W3C-07", "create reference standard (INVENTORY_OFFICER)", "inv", "POST", "/api/v1/wf3/reference-standards",
  { code: stdCode, name: `${TAG} standard`, potency: 98.5 }, [200, 201]);
const sId = typeof sCreate.data === "string" ? sCreate.data : sCreate.data?.id;
if (!rId || !sId) { console.error("missing ids", rId, sId); process.exit(2); }
await step("W3C-08", "reference standard PATCH with expected_version 1", "inv", "PATCH", `/api/v1/wf3/reference-standards/${sId}`,
  { name: `${TAG} standard v2`, potency: 99.1, expected_version: 1 }, 200);
await step("W3C-09", "reference standard PATCH with stale version is refused", "inv", "PATCH", `/api/v1/wf3/reference-standards/${sId}`,
  { name: "stale", potency: 99, expected_version: 1 }, 409, undefined, "VERSION_CONFLICT");
await step("W3C-10", "reference standard disable by QA_OFFICER (no lot yet)", "qa", "POST", `/api/v1/wf3/reference-standards/${sId}/active`,
  { active: false, reason: `${TAG} disable` }, 200);
await step("W3C-11", "reference standard re-enable by INVENTORY_OFFICER", "inv", "POST", `/api/v1/wf3/reference-standards/${sId}/active`,
  { active: true, reason: `${TAG} re-enable` }, 200);
await step("W3C-12", "analyst cannot create reference standard", "analyst", "POST", "/api/v1/wf3/reference-standards",
  { code: stdCode + "-A", name: "x", potency: 1 }, 403, undefined, "FORBIDDEN_ROLE");

// --- CoA register (INVENTORY_OFFICER or QA_OFFICER) ---
const coaHash = sha(`${TAG} coa ${rnd}`);
await step("W3C-13", "CoA register for the reference standard", "inv", "POST", "/api/v1/wf3/coa",
  { standard_id: sId, title: `${TAG} CoA`, version_label: "v1", content_hash: coaHash }, [200, 201]);
await step("W3C-14", "CoA with a malformed SHA-256 is refused (validation)", "inv", "POST", "/api/v1/wf3/coa",
  { standard_id: sId, title: "bad", version_label: "v2", content_hash: "not-a-hash" }, [400, 422], undefined, "VALIDATION");

// --- SDS register (reagent) ---
await step("W3C-15", "SDS record for the reagent (SHA-256 only)", "inv", "POST", "/api/v1/wf3/sds",
  { kind: "reagent", item_id: rId, title: `${TAG} SDS`, version_label: "1", content_hash: sha(`${TAG} sds ${rnd}`) }, [200, 201]);
await step("W3C-16", "SDS with a malformed hash is refused (validation)", "inv", "POST", "/api/v1/wf3/sds",
  { kind: "reagent", item_id: rId, title: "bad", version_label: "2", content_hash: "xyz" }, [400, 422], undefined, "VALIDATION");

// --- Standard lot and receipt (lot IN) ---
await step("W3C-17", "standard lot registered against the reference standard", "inv", "POST", "/api/v1/wf3/standard-lots",
  { standard_id: sId, lot_no: `${TAG}-SL-${rnd}`, valid_until: "2030-12-31" }, [200, 201]);
const rcpt = await step("W3C-18", "receipt: reagent lot IN (INVENTORY_OFFICER)", "inv", "POST", "/api/v1/wf3/receipts",
  { kind: "reagent", item_id: rId, lot_no: `${TAG}-RL-${rnd}`, expiry_at: "2030-12-31T00:00:00Z", quantity: 10, reason: `${TAG} receipt` }, [200, 201]);
await step("W3C-19", "analyst cannot receive a lot", "analyst", "POST", "/api/v1/wf3/receipts",
  { kind: "reagent", item_id: rId, lot_no: `${TAG}-X-${rnd}`, expiry_at: "2030-12-31T00:00:00Z", quantity: 1 }, 403, undefined, "FORBIDDEN_ROLE");
await step("W3C-20", "receipt with a negative quantity is refused (validation)", "inv", "POST", "/api/v1/wf3/receipts",
  { kind: "reagent", item_id: rId, lot_no: `${TAG}-NEG-${rnd}`, expiry_at: "2030-12-31T00:00:00Z", quantity: -1 }, [400, 422], undefined, "VALIDATION");
await step("W3C-21", "disable a reagent that now has a lot is refused", "inv", "POST", `/api/v1/wf3/reagents/${rId}/active`,
  { active: false, reason: `${TAG} must be refused` }, 409, undefined, "CATALOG_IN_USE");

// --- Reads after writes ---
for (const [id, route] of [["W3C-22", "/api/v1/wf3/reagents"], ["W3C-23", "/api/v1/wf3/reference-standards"], ["W3C-24", "/api/v1/wf3/coa"], ["W3C-25", "/api/v1/wf3/sds"], ["W3C-26", "/api/v1/wf3/inventory-ledger"]]) {
  await step(id, `read ${route} after writes`, "inv", "GET", route, undefined, 200);
}

const summary = { tag: TAG, stamp, total: log.length, pass: log.filter((r) => r.pass).length, fail: fails, reagent_id: rId, standard_id: sId, receipt: rcpt.data ?? null, steps: log };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, `w3close_api_${stamp}.json`), JSON.stringify(summary, null, 2));
console.log(`\n${summary.pass}/${summary.total} PASS, ${fails} FAIL. Evidence: w3close_api_${stamp}.json`);
process.exit(fails ? 1 : 0);
