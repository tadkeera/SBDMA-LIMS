import { test, expect, type Page, type Request as PwRequest } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { login, personaContext, MUTATING, type Persona, type ReviewPersona } from "../oq/helpers";

// Station 6D-FIX browser checks (DEC-109). Read-only matrix for the 16 affected rows in ar and en, plus one gated
// SoD check (RUN_MUTATING_OQ=1, SIMULATED data). Checks per page: no "could not load" row, no /rest/v1/ request,
// no HTTP 5xx from the app or the API. Results go to tests/evidence/w6-6d-fix/browser_checks.json (no secrets).

type Row = { id: string; path: string; persona: Persona | ReviewPersona; expect: string };
const ROWS: Row[] = [
  { id: "R01 PG-REG-SOURCES (GAP-6C1-01)", path: "/reg/sources", persona: "qa", expect: "list loads" },
  { id: "R02 PG-REG-EDITIONS (GAP-6C1-02)", path: "/reg/editions", persona: "approver", expect: "list loads" },
  { id: "R03 PG-AI-INSIGHTS (GAP-6C1-11)", path: "/ai/insights", persona: "auditor", expect: "list loads" },
  { id: "R04 PG-REG-REFS list (GAP-6C1-03)", path: "/reg/refs", persona: "qa", expect: "list loads" },
  { id: "R05 PG-AI-SEARCH (GAP-6C1-07)", path: "/ai/search?q=sample", persona: "analyst", expect: "search runs" },
  { id: "R06 PG-AI-CHAT (GAP-6C1-06)", path: "/ai/chat", persona: "analyst", expect: "chat renders" },
  { id: "R07 PG-OFF-STATUS all devices (GAP-6C2-03)", path: "/off/status", persona: "qa", expect: "all devices" },
  { id: "R08 PG-OFF-STATUS own devices", path: "/off/status", persona: "reception", expect: "own devices" },
  { id: "R09 PG-OFF-POLICY QA form (GAP-6C2-11)", path: "/off/policy", persona: "qa", expect: "form shown" },
  { id: "R10 PG-OFF-POLICY SUPER_ADMIN no form (GAP-6C2-11)", path: "/off/policy", persona: "admin", expect: "no form" },
  { id: "R11 PG-OFF-CACHE max_age seconds (GAP-6C2-13)", path: "/off/cache", persona: "reception", expect: "max_age (s)" },
  { id: "R12 PG-OFF-HISTORY own refusals (GAP-6C2-14)", path: "/off/history", persona: "reception", expect: "list loads" },
  { id: "R13 PG-OFF-FAILED status=FAILED", path: "/off/failed", persona: "qa", expect: "FAILED filter" },
  { id: "R14 PG-VAL-EVIDENCE file list (GAP-6C3-17)", path: "/val/evidence", persona: "labdir", expect: "file list loads" },
  { id: "R15 PG-VAL-PQ deviations ANALYST (GAP-6C3-16)", path: "/val/pq", persona: "analyst", expect: "deviations load" },
  { id: "R16 PG-VAL-PQ deviations AUTH_APPROVER (GAP-6C3-16)", path: "/val/pq", persona: "approver", expect: "deviations load" },
];
const LOCALES = ["ar", "en"] as const;
// The record route returns a UUID inside the response envelope; accept a bare string, {id}, or {data: ...}.
function extractId(j: unknown): string | undefined {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof j === "string" && uuid.test(j)) return j;
  if (j && typeof j === "object") {
    const o = j as Record<string, unknown>;
    for (const v of [o.id, o.deviation_id, o.data]) {
      if (typeof v === "string" && uuid.test(v)) return v;
      if (v && typeof v === "object" && typeof (v as { id?: unknown }).id === "string") return (v as { id: string }).id;
    }
  }
  return undefined;
}
const ERR = /تعذر تحميل|تعذر التحميل|could not load/i;

type Result = { row: string; locale: string; persona: string; path: string; status: number | null; could_not_load: number;
  rest_v1_requests: number; http_5xx: number; expect: string; pass: boolean; notes: string };
const results: Result[] = [];
const OUT_DIR = path.resolve(__dirname, "../../../../tests/evidence/w6-6d-fix");

function watch(page: Page) {
  const st = { rest: 0, s5xx: [] as string[], filterFailed: false };
  page.on("request", (r: PwRequest) => {
    if (r.url().includes("/rest/v1/")) st.rest++;
    if (r.url().includes("status=FAILED")) st.filterFailed = true;
  });
  page.on("response", (r) => { if (r.status() >= 500) st.s5xx.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return st;
}

for (const row of ROWS) {
  for (const loc of LOCALES) {
    test(`${row.id} [${loc}] ${row.persona}`, async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, row.persona);
      const st = watch(page);
      const sep = row.path.includes("?") ? "&" : "?";
      const resp = await page.goto(`/${loc}${row.path}`, { waitUntil: "networkidle" });
      const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      const couldNot = (body.match(new RegExp(ERR.source, "gi")) ?? []).length;
      const notes: string[] = [];
      let pass = (resp?.status() ?? 0) < 500 && couldNot === 0 && st.rest === 0 && st.s5xx.length === 0;
      if (row.id.startsWith("R10")) {
        const hasForm = (await page.getByRole("button", { name: /حفظ القاعدة|Save rule/ }).count()) > 0;
        notes.push(`save_form=${hasForm}`); pass = pass && !hasForm;
      }
      if (row.id.startsWith("R11")) {
        const ok = body.includes("max_age (s)") || body.includes("max_age (seconds)") || body.includes("max_age (ثوانٍ)");
        notes.push(`unit_label=${ok}`); pass = pass && ok;
      }
      if (row.id.startsWith("R13")) {
        // The failed page reads the queue on the server (SSR), so the browser never sends status=FAILED. Check the same API from this session.
        const f = await page.request.get("/api/v1/wf6/offline/queue?status=FAILED");
        const j = f.ok() ? ((await f.json()) as unknown) : null;
        const fr: Array<{ status?: string }> = Array.isArray(j) ? j : Array.isArray((j as { data?: unknown })?.data) ? (j as { data: Array<{ status?: string }> }).data : [];
        const keys = j && !Array.isArray(j) ? Object.keys(j as object).join("|") : "array";
        const allFailed = fr.length > 0 && fr.every((x) => x.status === "FAILED");
        notes.push(`api_status=${f.status()} shape=${keys} failed_rows=${fr.length} all_FAILED=${allFailed}`);
        pass = pass && f.status() === 200 && allFailed;
      }
      if (row.id.startsWith("R05")) { const inp = await page.locator('input[name="q"]').count(); pass = pass && inp === 1; notes.push(`search_input=${inp}`); }
      if (st.s5xx.length) notes.push(`5xx=${st.s5xx.join(";")}`);
      results.push({ row: row.id, locale: loc, persona: row.persona, path: row.path, status: resp?.status() ?? null,
        could_not_load: couldNot, rest_v1_requests: st.rest, http_5xx: st.s5xx.length, expect: row.expect, pass, notes: notes.join(" ") });
      await ctx.close();
      expect(couldNot, `could-not-load rows on ${row.path} ${loc}`).toBe(0);
      expect(st.rest, "/rest/v1/ requests").toBe(0);
      expect(st.s5xx, "5xx responses").toEqual([]);
    });
  }
}

test.describe("SoD and 403 refusals (gated, SIMULATED)", () => {
  test.skip(!MUTATING, "GATED: RUN_MUTATING_OQ=1 not set.");
  test("QA_OFFICER cannot dispose a deviation it recorded (SELF_APPROVAL_FORBIDDEN -> 403)", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "qa");
    const projects = await page.request.get("/api/v1/wf6/validation/projects");
    expect(projects.status()).toBe(200);
    const pj = (await projects.json()) as unknown;
    const list: Array<{ id: string }> = Array.isArray(pj) ? pj : Array.isArray((pj as { data?: unknown })?.data) ? (pj as { data: Array<{ id: string }> }).data : [];
    const stamp = `SIMULATED-6DFIX-${Date.now().toString(36).toUpperCase()}`;
    let projectId: string = list[0]?.id ?? "";
    if (!projectId) {
      // No project yet: create a SIMULATED one (QA_OFFICER may save projects).
      const mk = await page.request.post("/api/v1/wf6/validation/projects", {
        data: { system_name: `${stamp} system`, scope: "SIMULATED scope for 6D-FIX SoD check", environment: "SIMULATED", owner_id: null, status: null },
      });
      expect(mk.status(), "create SIMULATED project").toBe(201);
      const mj = (await mk.json()) as { id?: string; data?: { id?: string } };
      projectId = mj.id ?? mj.data?.id ?? "";
    }
    const rec = await page.request.post("/api/v1/wf6/validation/deviations", {
      data: { project_id: projectId, test_id: null, description: `${stamp} self-disposal check`, severity: "Minor", capa_id: null },
    });
    expect(rec.status(), "record").toBe(201);
    const recBody = (await rec.json()) as unknown;
    const devId = extractId(recBody) ?? "";
    expect(devId, "deviation id from record response").toMatch(/^[0-9a-f-]{36}$/);
    const disp = await page.request.post(`/api/v1/wf6/validation/deviations/${devId}/disposition`, { data: { disposition: "Accepted" } });
    const body = await disp.text();
    results.push({ row: "SOD-01 deviation self-disposition", locale: "-", persona: "qa", path: "/api/v1/wf6/validation/deviations/{id}/disposition",
      status: disp.status(), could_not_load: 0, rest_v1_requests: 0, http_5xx: disp.status() >= 500 ? 1 : 0, expect: "403",
      pass: disp.status() === 403, notes: `code=${(body.match(/SELF_APPROVAL_FORBIDDEN|FORBIDDEN|[A-Z_]{6,}/) ?? ["?"])[0]}` });
    expect(disp.status()).toBe(403);
    await ctx.close();
  });
});

test.afterAll(() => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "browser_checks.json"), JSON.stringify({ generated_by: "tests/e2e/w6d/w6d.spec.ts", rows: results }, null, 2));
  const pass = results.filter((r) => r.pass).length;
  console.log(`BROWSER_CHECKS ${pass}/${results.length} pass; could_not_load=${results.reduce((a, r) => a + r.could_not_load, 0)}; rest_v1=${results.reduce((a, r) => a + r.rest_v1_requests, 0)}; 5xx=${results.reduce((a, r) => a + r.http_5xx, 0)}`);
});

export { login };
