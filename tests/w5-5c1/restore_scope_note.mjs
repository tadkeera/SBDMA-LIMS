// Station 5C-1 (DEC-96 §1.2): restore the QA_OFFICER / admin mapping scope_note to its seed text through the admin path.
// Seed source: supabase/migrations/0006_rbac_seed.sql, line 61: ('QA_OFFICER','admin','quality setup').
// The 5B HTTP probe (tests/w5-5b/http_5b.mjs) revoked and re-granted this mapping, so its scope_note became the probe text.
// Path: SUPER_ADMIN sign-in, POST /api/v1/wf5/role-matrix revoke, then grant with reason "quality setup" (the grant writes the reason as scope_note).
// Passwords and tokens are read at run time and never printed. Output: tests/evidence/w5-5c1/scope_note_restore.json (no secrets).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..", "..");
const BASE = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const EXPECTED = "quality setup";
const ROLE = "QA_OFFICER";
const PERM = "admin";
const EMAIL = "demo.admin@example.com";

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return out;
}
const env = { ...readEnv(path.join(ROOT, "web", ".env.local")), ...process.env };
const SUPA = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!SUPA || !ANON) { console.error("missing supabase env"); process.exit(2); }

const creds = [process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt",
               process.env.TEST_CREDENTIALS_FILE ?? "/home/user/work/test_accounts_credentials.txt"];
const line = creds.filter((f) => fs.existsSync(f)).flatMap((f) => fs.readFileSync(f, "utf8").split("\n")).find((l) => l.startsWith(EMAIL + " / "));
const pw = line ? line.slice(EMAIL.length + 3).split("   (")[0] : null;
if (!pw) { console.error("no credential line for the SUPER_ADMIN persona"); process.exit(2); }

const si = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
  method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: pw }),
});
const sj = await si.json().catch(() => ({}));
if (!si.ok || !sj.access_token) { console.error("sign-in failed"); process.exit(3); }
const auth = { authorization: `Bearer ${sj.access_token}`, "content-type": "application/json" };

async function matrixRow() {
  const r = await fetch(`${BASE}/api/v1/wf5/role-matrix`, { headers: auth });
  const j = await r.json();
  return { status: r.status, row: (j.data ?? []).find((x) => x.role_code === ROLE && x.permission_code === PERM) ?? null };
}
async function post(body) {
  const r = await fetch(`${BASE}/api/v1/wf5/role-matrix`, { method: "POST", headers: auth, body: JSON.stringify(body) });
  return { status: r.status };
}

const before = await matrixRow();
const steps = [];
if (!before.row) { console.error("mapping not found"); process.exit(4); }
if (before.row.scope_note !== EXPECTED) {
  steps.push({ step: "revoke", ...(await post({ role_code: ROLE, permission_code: PERM, grant: false, reason: "restore scope_note: revoke step (SIMULATED-5C1)" })) });
  steps.push({ step: "grant_with_seed_text", ...(await post({ role_code: ROLE, permission_code: PERM, grant: true, reason: EXPECTED })) });
}
const after = await matrixRow();
const ok = after.row?.scope_note === EXPECTED;
const result = { mapping: `${ROLE}/${PERM}`, seed_source: "0006_rbac_seed.sql line 61", expected: EXPECTED,
  scope_note_before: before.row.scope_note, scope_note_after: after.row?.scope_note ?? null, steps, restored: ok };
const out = path.join(ROOT, "tests", "evidence", "w5-5c1", "scope_note_restore.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
process.exit(ok ? 0 : 5);
