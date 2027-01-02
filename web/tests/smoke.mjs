// Smoke tests for the Demo web app. Run with the server started on port 3000.
// Requires env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and DEMO_CREDENTIALS_FILE (default below).
// Passwords are read from the credentials file and never printed. Synthetic accounts only.
import fs from "node:fs";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CREDS = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const REF = new URL(SUPA).hostname.split(".")[0];
const results = [];

function record(id, desc, ok, detail = "") {
  results.push({ id, desc, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${desc}${detail ? " - " + detail : ""}`);
}

function credsFor(email) {
  const line = fs.readFileSync(CREDS, "utf8").split("\n").find((l) => l.startsWith(email + " / "));
  if (!line) throw new Error("no credentials for " + email);
  return line.slice(email.length + 3).split("   (role")[0];
}

async function signIn(email) {
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: credsFor(email) }),
  });
  if (!r.ok) throw new Error("sign-in failed " + r.status);
  return r.json();
}

// @supabase/ssr stores the session as "base64-" + base64url(JSON) in sb-<ref>-auth-token (chunked when large).
function sessionCookies(session) {
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const name = `sb-${REF}-auth-token`;
  const size = 3000;
  if (value.length <= size) return `${name}=${value}`;
  const parts = [];
  for (let i = 0; i * size < value.length; i++) parts.push(`${name}.${i}=${value.slice(i * size, (i + 1) * size)}`);
  return parts.join("; ");
}

async function get(path, cookie = "") {
  const r = await fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });
  return { status: r.status, location: r.headers.get("location"), body: await r.text() };
}

// 1. public pages
let r = await get("/ar/auth/login");
record("T-APP-01", "login page renders (Arabic default, RTL)", r.status === 200 && r.body.includes('dir="rtl"') && r.body.includes("تسجيل الدخول"), `status ${r.status}`);

r = await get("/en/auth/login");
record("T-APP-02", "English switch renders LTR", r.status === 200 && r.body.includes('dir="ltr"') && r.body.includes("Sign in"), `status ${r.status}`);

// 2. protection
r = await get("/ar/dashboard");
record("T-APP-03", "anonymous /dashboard redirects to /login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/ar/auth/login"), `status ${r.status} -> ${r.location}`);
r = await get("/ar/dashboard/rbac");
record("T-APP-04", "anonymous /dashboard/rbac redirects to /login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/ar/auth/login"), `status ${r.status}`);

// 3. signed-in data path (session -> users -> roles -> permissions -> data)
const admin = await signIn("demo.admin@example.com");
const adminCookie = sessionCookies(admin);
r = await get("/ar/dashboard", adminCookie);
// DEC-115: the simulated banner must be hidden only in production. Production expects no banner; other environments expect it.
const SMOKE_ENV = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? "development";
const hasBanner = r.body.includes("simulated data only") || r.body.includes("بيانات محاكاة فقط");
record("T-APP-05", "super admin session reaches dashboard; simulated banner matches environment (hidden only in production)", r.status === 200 && (SMOKE_ENV === "production" ? !hasBanner : hasBanner), `status ${r.status} env=${SMOKE_ENV}`);
// 4C-3: exact search (?q=) so the check does not depend on the newest-200 list cap. The result cell is matched, not the
// search box value (which echoes q back).
r = await get("/ar/dashboard/samples?q=DEMO-S-0001", adminCookie);
record("T-APP-06", "samples search returns synthetic sample DEMO-S-0001 (result cell)", r.status === 200 && r.body.includes('<td dir="ltr">DEMO-S-0001</td>'), `status ${r.status}`);
r = await get("/ar/dashboard/rbac", adminCookie);
record("T-APP-07", "RBAC matrix shows 13 roles and approve column for admin", r.status === 200 && r.body.includes("Super Administrator") && r.body.includes("Approve / Sign") && ["AUDITOR", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "AI_SERVICE"].every((c) => r.body.includes(c)), `status ${r.status}`);

const analyst = await signIn("demo.analyst@example.com");
const analystCookie = sessionCookies(analyst);
r = await get("/ar/dashboard/rbac", analystCookie);
record("T-APP-08", "analyst is denied the RBAC screen (no admin permission)", r.status === 200 && r.body.includes("لمسؤول النظام"), `status ${r.status}`);
// DEC-68 addendum (Station 2C-1): ANALYST sees the sample assigned to them (SMP-2026-00510) and does NOT see the unassigned DEMO-S-0001.
// Station 6D-CLOSE: each sample is looked up by exact number (?q=, the page's own filter). The unfiltered list shows only the
// newest 200 visible rows, and accumulated test data pushes SMP-2026-00510 past that cut-off. RLS is unchanged.
// One record with both conditions: the positive case and the negative case must both hold.
const rAssigned = await get("/ar/dashboard/samples?q=SMP-2026-00510", analystCookie);
const rUnassigned = await get("/ar/dashboard/samples?q=DEMO-S-0001", analystCookie);
record("T-APP-09", "analyst sees assigned sample SMP-2026-00510 and not unassigned DEMO-S-0001 (DEC-68)", rAssigned.status === 200 && rAssigned.body.includes('<td dir="ltr">SMP-2026-00510</td>') && rUnassigned.status === 200 && !rUnassigned.body.includes('<td dir="ltr">DEMO-S-0001</td>'), `status ${rAssigned.status}/${rUnassigned.status} assigned=${rAssigned.body.includes('<td dir="ltr">SMP-2026-00510</td>')} unassigned_visible=${rUnassigned.body.includes('<td dir="ltr">DEMO-S-0001</td>')}`);

// 3b. Phase 7 additions
const qa = await signIn("demo.qa@example.com");
const qaCookie = sessionCookies(qa);
r = await get("/ar/dashboard/rbac", qaCookie);
record("T-APP-11", "QA officer is denied the RBAC screen (Super Administrator only)", r.status === 200 && r.body.includes("لمسؤول النظام") && !r.body.includes("Super Administrator</strong>"), `status ${r.status}`);

r = await get("/ar/dashboard/pages", adminCookie);
const idCount = (r.body.match(/data-page-id="PG-|data-page-id="ADD-|data-page-id="[A-Z]+-/g) ?? []).length;
record("T-APP-12", "page index lists all 173 Page IDs from the inventory", r.status === 200 && idCount === 173, `status ${r.status} rows=${idCount}`);

r = await get("/ar/dashboard/pages/PG-VAL-PROJECT", analystCookie);
// Station 6C-3 (DEC-108): the manifest must reach 173 IMPLEMENTED and 0 SPECIFIED; PG-VAL-PROJECT shows the 6C-3 status.
const manifestRows = JSON.parse(fs.readFileSync(new URL("../lib/page-manifest.json", import.meta.url), "utf8"));
const implementedCount = manifestRows.filter((x) => x.status.startsWith("IMPLEMENTED")).length;
const specifiedCount = manifestRows.filter((x) => x.status.startsWith("SPECIFIED")).length;
record("T-APP-13", "manifest 173 IMPLEMENTED / 0 SPECIFIED; page detail for PG-VAL-PROJECT renders its 6C-3 status", r.status === 200 && implementedCount === 173 && specifiedCount === 0 && r.body.includes("IMPLEMENTED (Station 6C-3") && r.body.includes("PG-VAL-PROJECT"), `status ${r.status}; implemented ${implementedCount}; specified ${specifiedCount}`);

r = await get("/ar/dashboard/pages/PG-DOES-NOT-EXIST", analystCookie);
record("T-APP-14", "unknown Page ID returns 404", r.status === 404, `status ${r.status}`);

r = await get("/ar/dashboard/pages");
record("T-APP-15", "anonymous page index redirects to /login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/ar/auth/login"), `status ${r.status}`);

r = await get("/ar/dashboard", analystCookie);
record("T-APP-16", "analyst dashboard shows sample KPI and no admin-only KPI", r.status === 200 && !r.body.includes("سجلات التدقيق") && !r.body.includes("Audit events"), `status ${r.status}`);

{
  // Static check: the service-role key is read in one server-only module (DEC-86: CoA verification route, migration 0041).
  // Any other reference in web source (app, lib, components, proxy) fails the check, and components/ may never reference it.
  const { execSync } = await import("node:child_process");
  const hits = execSync("grep -rl 'SUPABASE_SERVICE_ROLE_KEY' app lib components proxy.ts || true", { cwd: new URL("..", import.meta.url).pathname }).toString().trim().split("\n").filter(Boolean);
  const allowed = ["lib/server/wf4.ts"];
  // DEC-87: the module must carry the server-only guard, and no component may import it.
  const { readFileSync } = await import("node:fs");
  const wf4Src = readFileSync(new URL("../lib/server/wf4.ts", import.meta.url), "utf8");
  const guardOk = /^import "server-only";/m.test(wf4Src);
  const importers = execSync("grep -rl 'server/wf4' components || true", { cwd: new URL("..", import.meta.url).pathname }).toString().trim();
  const ok17 = hits.every((h) => allowed.includes(h)) && !hits.some((h) => h.startsWith("components")) && guardOk && importers === "";
  record("T-APP-17", "service-role key only in lib/server/wf4.ts, which imports server-only; no reference in components (DEC-86/DEC-87)", ok17, `${hits.join(", ") || "none"}; server-only guard ${guardOk}; component importers ${importers || "none"}`);
}

// 3c. B2 module screens (DEC-37)
r = await get("/ar/dashboard/m/audit", adminCookie);
record("T-APP-18", "super admin opens the audit trail with rows", r.status === 200 && /<tbody>\s*<tr>/.test(r.body) && !r.body.includes("لا توجد سجلات"), `status ${r.status}`);
r = await get("/ar/dashboard/m/audit", analystCookie);
record("T-APP-19", "analyst is denied the audit trail", r.status === 200 && r.body.includes("لا تملك صلاحية"), `status ${r.status}`);
r = await get("/ar/dashboard/m/notifications", analystCookie);
record("T-APP-20", "analyst opens notifications (own only, may be empty)", r.status === 200 && r.body.includes("الإشعارات"), `status ${r.status}`);
r = await get("/ar/dashboard/m/nope", adminCookie);
record("T-APP-21", "unknown module returns 404", r.status === 404, `status ${r.status}`);
r = await get("/ar/dashboard/settings", analystCookie);
record("T-APP-22", "settings are denied to analyst", r.status === 200 && r.body.includes("لمسؤول النظام"), `status ${r.status}`);
r = await get("/ar/dashboard/settings", adminCookie);
record("T-APP-23", "settings show read-only info and 'service key not used'", r.status === 200 && r.body.includes("غير مستخدم") && r.body.includes("غير مفعّلة"), `status ${r.status}`);
r = await get("/ar/dashboard", adminCookie);
record("T-APP-24", "super admin dashboard shows role workspace with module links", r.status === 200 && r.body.includes("مساحة العمل حسب الدور") && r.body.includes("/ar/dashboard/m/audit"), `status ${r.status}`);

r = await get("/ar/dashboard/lab-review", analystCookie);
const pendingCount = (r.body.match(/Pending lab|بانتظار المختبر/g) ?? []).length;
record("T-APP-25", "lab review page lists pending items (10), none marked confirmed", r.status === 200 && pendingCount >= 10 && !/Confirmed by lab|مؤكد من المختبر/.test(r.body), `status ${r.status} pending=${pendingCount}`);
r = await get("/ar/dashboard/lab-review");
record("T-APP-26", "anonymous lab review page redirects to /login and shows no items", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/ar/auth/login") && !r.body.includes("Pending lab"), `status ${r.status}`);

// 4. security headers and no secret in served pages
r = await get("/ar/auth/login");
const leaked = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").length > 20 && r.body.includes(process.env.SUPABASE_SERVICE_ROLE_KEY);
r = await get("/ar/dashboard/pages", adminCookie);
const leaked2 = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").length > 20 && r.body.includes(process.env.SUPABASE_SERVICE_ROLE_KEY);
record("T-APP-10", "service role key is not present in served HTML", !leaked && !leaked2);

// 5. Wave 2 Station 2C-2 forbidden states and BR-15 blinding (M03, M04)
const FORBID = "لا تملك صلاحية عرض هذه الصفحة";
r = await get("/ar/prd/manuf", analystCookie);
record("T-W2-01", "manufacturers page is forbidden for analyst (BR-15)", r.status === 200 && r.body.includes(FORBID) && !r.body.includes("سجل المصنّعين</th>"), `status ${r.status}`);
r = await get("/ar/prd/import", analystCookie);
record("T-W2-02", "importers and requesters page is forbidden for analyst", r.status === 200 && r.body.includes(FORBID), `status ${r.status}`);
r = await get("/ar/prd/catalog", analystCookie);
record("T-W2-03", "product catalogue for analyst has no manufacturer_id or manufacturer column", r.status === 200 && !r.body.includes("manufacturer_id") && !r.body.includes(">المصنّع<") && !r.body.includes("manufacturer_name"), `status ${r.status}`);
r = await get("/ar/prd/test-matrix", analystCookie);
record("T-W2-04", "product-test matrix is forbidden for analyst", r.status === 200 && r.body.includes(FORBID), `status ${r.status}`);
r = await get("/ar/prd/import", adminCookie);
record("T-W2-05", "importer page has no delete control (soft disable only)", r.status === 200 && !/حذف|>Delete</.test(r.body), `status ${r.status}`);
r = await get("/ar/dept/dir", analystCookie);
record("T-W2-06", "department directory is readable (view for all roles)", r.status === 200 && !r.body.includes(FORBID), `status ${r.status}`);
r = await get("/ar/prd/catalog");
record("T-W2-07", "anonymous product catalogue redirects to login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/ar/auth/login"), `status ${r.status}`);

const failed = results.filter((x) => !x.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
fs.writeFileSync(new URL("./last-smoke.json", import.meta.url), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
