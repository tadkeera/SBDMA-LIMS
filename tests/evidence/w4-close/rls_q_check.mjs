// Wave 4 close, read-only check (no writes): the ?q=sample_no search on /dashboard/samples must not expose a sample the
// caller is not allowed to see. Positive control: ANALYST sees the sample assigned to them (SMP-2026-00510, DEC-68).
// Negative: ANALYST searches DEMO-S-0001 (unassigned) and must get no result cell. Only GET requests. Credentials are
// read in-process and never printed.
import fs from "node:fs";
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CREDS = process.env.DEMO_CREDENTIALS_FILE ?? "/home/user/work/demo_credentials.txt";
const REF = new URL(SUPA).hostname.split(".")[0];
const email = "demo.analyst@example.com";
const line = fs.readFileSync(CREDS, "utf8").split("\n").find((l) => l.startsWith(email + " / "));
if (!line) throw new Error("no credentials line");
const password = line.slice(email.length + 3).split("   (role")[0];
const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, { method: "POST",
  headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
if (!r.ok) throw new Error("sign-in failed " + r.status);
const session = await r.json();
const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
const cookie = `sb-${REF}-auth-token=${value}`;
async function get(p) {
  const res = await fetch(BASE + p, { headers: { cookie }, redirect: "manual" });
  return { status: res.status, body: await res.text() };
}
const cell = (no) => `<td dir="ltr">${no}</td>`;
const pos = await get("/ar/dashboard/samples?q=SMP-2026-00510");
const neg = await get("/ar/dashboard/samples?q=DEMO-S-0001");
const out = {
  positive_control: { q: "SMP-2026-00510", status: pos.status, cell_shown: pos.body.includes(cell("SMP-2026-00510")) },
  negative: { q: "DEMO-S-0001", status: neg.status, cell_shown: neg.body.includes(cell("DEMO-S-0001")), forbidden_text: neg.body.includes("لا تملك") },
};
out.pass = out.positive_control.status === 200 && out.positive_control.cell_shown && out.negative.status === 200 && !out.negative.cell_shown;
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(new URL("./rls_q_check.json", import.meta.url), JSON.stringify(out, null, 1));
process.exitCode = out.pass ? 0 : 1;
