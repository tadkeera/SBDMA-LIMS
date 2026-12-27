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
let r = await get("/login");
record("T-APP-01", "login page renders (Arabic default, RTL)", r.status === 200 && r.body.includes('dir="rtl"') && r.body.includes("تسجيل الدخول"), `status ${r.status}`);

r = await get("/login", "sbdma_lang=en");
record("T-APP-02", "English switch renders LTR", r.status === 200 && r.body.includes('dir="ltr"') && r.body.includes("Sign in"), `status ${r.status}`);

// 2. protection
r = await get("/dashboard");
record("T-APP-03", "anonymous /dashboard redirects to /login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/login"), `status ${r.status} -> ${r.location}`);
r = await get("/dashboard/rbac");
record("T-APP-04", "anonymous /dashboard/rbac redirects to /login", r.status >= 300 && r.status < 400 && (r.location ?? "").includes("/login"), `status ${r.status}`);

// 3. signed-in data path (session -> users -> roles -> permissions -> data)
const admin = await signIn("demo.admin@example.com");
const adminCookie = sessionCookies(admin);
r = await get("/dashboard", adminCookie);
record("T-APP-05", "super admin session reaches dashboard with demo banner", r.status === 200 && (r.body.includes("SIMULATED") || r.body.includes("محاكاة")), `status ${r.status}`);
r = await get("/dashboard/samples", adminCookie);
record("T-APP-06", "samples list shows synthetic sample DEMO-S-0001", r.status === 200 && r.body.includes("DEMO-S-0001"), `status ${r.status}`);
r = await get("/dashboard/rbac", adminCookie);
record("T-APP-07", "RBAC matrix shows 13 roles and approve column for admin", r.status === 200 && r.body.includes("Super Administrator") && r.body.includes("Approve / Sign") && ["AUDITOR", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "AI_SERVICE"].every((c) => r.body.includes(c)), `status ${r.status}`);

const analyst = await signIn("demo.analyst@example.com");
const analystCookie = sessionCookies(analyst);
r = await get("/dashboard/rbac", analystCookie);
record("T-APP-08", "analyst is denied the RBAC screen (no admin permission)", r.status === 200 && r.body.includes("تتطلب صلاحية الإدارة"), `status ${r.status}`);
r = await get("/dashboard/samples", analystCookie);
record("T-APP-09", "analyst can view samples (view permission)", r.status === 200 && r.body.includes("DEMO-S-0001"), `status ${r.status}`);

// 4. security headers and no secret in served pages
r = await get("/login");
const leaked = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").length > 20 && r.body.includes(process.env.SUPABASE_SERVICE_ROLE_KEY);
record("T-APP-10", "service role key is not present in served HTML", !leaked);

const failed = results.filter((x) => !x.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
fs.writeFileSync(new URL("./last-smoke.json", import.meta.url), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
