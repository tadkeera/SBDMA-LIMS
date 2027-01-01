import { test, expect, type Request as PwRequest } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { personaContext, type Persona, type ReviewPersona } from "../oq/helpers";

// GAP-6C1-11 close-out (DEC-110). /ai/insights: DEPT_MANAGER gets the standard Forbidden state and no insights API call.
// LAB_DIRECTOR, QA_OFFICER and AUDITOR keep access (no Forbidden text). Every page: 0 could-not-load rows, 0 /rest/v1/, 0 5xx.
type Who = { name: string; persona: Persona | ReviewPersona; allowed: boolean };
const WHO: Who[] = [
  { name: "DEPT_MANAGER", persona: "dept", allowed: false },
  { name: "LAB_DIRECTOR", persona: "labdir", allowed: true },
  { name: "QA_OFFICER", persona: "qa", allowed: true },
  { name: "AUDITOR", persona: "auditor", allowed: true },
];
const LOCALES = ["ar", "en"] as const;
const FORBIDDEN_RE = /لا تملك صلاحية|do not have permission/;
const ERR_RE = /تعذر تحميل|تعذر التحميل|could not load/i;
type Row = { role: string; locale: string; http: number | null; forbidden_shown: boolean; expected_allowed: boolean;
  insights_api_calls: number; could_not_load: number; rest_v1_requests: number; http_5xx: number; pass: boolean };
const rows: Row[] = [];
const OUT = path.resolve(__dirname, "../../../../tests/evidence/w6-close");

for (const w of WHO) for (const loc of LOCALES) {
  test(`${w.name} [${loc}] /ai/insights`, async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, w.persona);
    let rest = 0, api = 0; const s5 : string[] = [];
    page.on("request", (r: PwRequest) => {
      if (r.url().includes("/rest/v1/")) rest++;
      if (new URL(r.url()).pathname.startsWith("/api/v1/wf6/ai/insights")) api++;
    });
    page.on("response", (r) => { if (r.status() >= 500) s5.push(String(r.status())); });
    const resp = await page.goto(`/${loc}/ai/insights`, { waitUntil: "networkidle" });
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const forbidden = FORBIDDEN_RE.test(body);
    const couldNot = (body.match(new RegExp(ERR_RE.source, "gi")) ?? []).length;
    const ok = forbidden === !w.allowed && couldNot === 0 && rest === 0 && s5.length === 0 && (w.allowed || api === 0);
    rows.push({ role: w.name, locale: loc, http: resp?.status() ?? null, forbidden_shown: forbidden, expected_allowed: w.allowed,
      insights_api_calls: api, could_not_load: couldNot, rest_v1_requests: rest, http_5xx: s5.length, pass: ok });
    await ctx.close();
    expect(forbidden, `forbidden state for ${w.name} ${loc}`).toBe(!w.allowed);
    expect(couldNot, "could-not-load rows").toBe(0);
    expect(rest, "/rest/v1/ requests").toBe(0);
    expect(s5, "5xx").toEqual([]);
  });
}

test.afterAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "insights_role_check.json"), JSON.stringify({ route: "/ai/insights", generated_by: "tests/e2e/w6close/insights-roles.spec.ts", rows }, null, 2));
  console.log(`INSIGHTS_ROLE_CHECK ${rows.filter((r) => r.pass).length}/${rows.length} pass`);
});

