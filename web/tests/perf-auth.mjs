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


// Phase 8 open item: timing of protected pages with a real session (5 runs each, median). Synthetic accounts only.
const pages = ["/ar/dashboard", "/ar/dashboard/samples", "/ar/dashboard/pages", "/ar/dashboard/lab-review", "/ar/dashboard/rbac"];
const s = await signIn("demo.admin@example.com");
const cookie = sessionCookies(s);
const out = [];
for (const p of pages) {
  const times = [];
  let status = 0;
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    const r = await get(p, cookie);
    times.push(performance.now() - t0);
    status = r.status;
  }
  times.sort((a, b) => a - b);
  out.push({ page: p, status, medianMs: Math.round(times[2]), maxMs: Math.round(times[4]) });
  console.log(`${status} ${p} median=${Math.round(times[2])}ms max=${Math.round(times[4])}ms`);
}
const ok = out.every((o) => o.status === 200 && o.maxMs <= 2500);
console.log(ok ? "PASS T-PERF-01 protected pages within NFR-01 target 2.5 s (max of 5 runs, single user; reference load not yet defined)" : "FAIL T-PERF-01 protected pages within NFR-01 target 2.5 s (single user)");
fs.writeFileSync("tests/last-perf.json", JSON.stringify(out, null, 2));
