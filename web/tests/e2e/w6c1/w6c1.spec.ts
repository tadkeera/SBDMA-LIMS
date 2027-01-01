// Station 6C-1 browser evidence (owner file 38). Role matrix across ar/en for the 12 approved screens.
// Checks per page: HTTP status, html dir, standard Forbidden state, 0 requests to /rest/v1/, 0 HTTP 5xx.
// Also: AUDITOR write returns 403 (API probe), blocked AI action shows a refusal and is logged, and one advisory chat session.
// Simulated rows are kept (DEC-09). Credentials are read by helpers.ts and never printed.
import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { login } from "../oq/helpers";

const OUT = path.resolve(__dirname, "../../../../tests/evidence/w6-6c1");
fs.mkdirSync(OUT, { recursive: true });

const AI12 = ["ANALYST", "AUDITOR", "AUTH_APPROVER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "LAB_DIRECTOR", "QA_OFFICER", "RECEPTION_OFFICER", "SUPER_ADMIN", "TECH_REVIEWER", "TRAINING_COORDINATOR"];

// Roles from the approved CSV "Roles allowed" column (docs/PAGE_SPEC_MASTER_APPROVED_173.csv).
const SCREENS: { route: string; roles: string[]; advisory: boolean }[] = [
  { route: "/reg/sources", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], advisory: false },
  { route: "/reg/editions", roles: ["QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "TECH_REVIEWER", "AUDITOR"], advisory: false },
  { route: "/reg/refs", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "AUDITOR", "ANALYST"], advisory: false },
  { route: "/reg/license", roles: ["QA_OFFICER", "SUPER_ADMIN", "LAB_DIRECTOR", "AUDITOR"], advisory: false },
  { route: "/res/usage", roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "AUDITOR"], advisory: false },
  { route: "/ai/chat", roles: AI12, advisory: true },
  { route: "/ai/search", roles: AI12, advisory: true },
  { route: "/ai/sources", roles: AI12, advisory: true },
  { route: "/ai/pdf", roles: ["QA_OFFICER", "RECEPTION_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER"], advisory: true },
  { route: "/ai/oos", roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "AUTH_APPROVER", "LAB_DIRECTOR"], advisory: true },
  { route: "/ai/insights", roles: ["LAB_DIRECTOR", "QA_OFFICER", "AUDITOR"], advisory: true }, // DEC-110: DEPT_MANAGER removed (GAP-6C1-11 DEFERRED)
  { route: "/ai/feedback", roles: AI12, advisory: true },
];

const PERSONA_ROLE: Record<string, string> = {
  admin: "SUPER_ADMIN", analyst: "ANALYST", qa: "QA_OFFICER", reception: "RECEPTION_OFFICER",
  dept: "DEPT_MANAGER", trainco: "TRAINING_COORDINATOR", instoff: "INSTRUMENT_OFFICER", inventory: "INVENTORY_OFFICER",
  tech: "TECH_REVIEWER", approver: "AUTH_APPROVER", labdir: "LAB_DIRECTOR", auditor: "AUDITOR",
};

type Row = { persona: string; role: string; route: string; lang: string; status: number; dir: string | null; expectedAllowed: boolean; forbiddenShown: boolean; apiErrorShown: boolean; advisoryShown: boolean | null; pass: boolean };
const rows: Row[] = [];

const FORBIDDEN_RE = /لا تملك صلاحية|do not have permission/;
const APIERR_RE = /تعذر تحميل|Could not load/;
const ADVISORY = "Advisory Only — Local Deterministic Engine";

async function watch(page: Page) {
  const rest: string[] = [];
  const server5xx: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/rest/v1/")) rest.push(r.method() + " " + new URL(r.url()).pathname); });
  page.on("response", (r) => { if (r.status() >= 500) server5xx.push(r.status() + " " + new URL(r.url()).pathname); });
  return { rest, server5xx };
}

for (const [persona, role] of Object.entries(PERSONA_ROLE)) {
  test(`role matrix ar/en: ${persona} (${role})`, async ({ page }) => {
    const w = await watch(page);
    await login(page, persona as Parameters<typeof login>[1]);
    for (const s of SCREENS) {
      for (const lang of ["ar", "en"] as const) {
        const res = await page.goto(`/${lang}${s.route}`, { waitUntil: "load" });
        await page.waitForLoadState("networkidle").catch(() => undefined);
        const status = res?.status() ?? 0;
        const dir = await page.locator("html").getAttribute("dir");
        const alerts = page.locator('[role="alert"]');
        const forbiddenShown = (await alerts.filter({ hasText: FORBIDDEN_RE }).count()) > 0;
        const apiErrorShown = (await alerts.filter({ hasText: APIERR_RE }).count()) > 0;
        const expectedAllowed = s.roles.includes(role);
        const advisoryShown = s.advisory ? (await page.getByText(ADVISORY, { exact: false }).count()) > 0 : null;
        const dirOk = dir === (lang === "ar" ? "rtl" : "ltr");
        const stateOk = expectedAllowed ? !forbiddenShown : forbiddenShown;
        const pass = status === 200 && dirOk && stateOk && (advisoryShown === null || advisoryShown === expectedAllowed);
        rows.push({ persona, role, route: s.route, lang, status, dir, expectedAllowed, forbiddenShown, apiErrorShown, advisoryShown, pass });
        if (expectedAllowed && !pass) console.log(`FAIL ${persona} ${lang} ${s.route} status=${status} dir=${dir} forbidden=${forbiddenShown}`);
      }
    }
    fs.writeFileSync(path.join(OUT, `matrix-${persona}.json`), JSON.stringify(rows.filter((r) => r.persona === persona), null, 2));
    expect(w.rest, "requests to /rest/v1/ from the browser").toEqual([]);
    expect(w.server5xx, "HTTP 5xx responses").toEqual([]);
    expect(rows.filter((r) => r.persona === persona && !r.pass), "failed matrix rows").toEqual([]);
  });
}

test("AUDITOR write probes return 403 (API)", async ({ page }) => {
  await login(page, "auditor");
  const probes = [
    { url: "/api/v1/wf6/regulatory/sources", body: { code: "AUD-PROBE-6C1", name: "Auditor write probe", source_type: "PROBE" } },
    { url: `/api/v1/wf6/resources/alerts/${crypto.randomUUID()}/acknowledge`, body: {} },
    { url: "/api/v1/wf6/ai/models", body: { provider: "PROBE", model_name: "probe", deployment_type: "LOCAL", version_label: "0", data_policy_ref: "probe" } },
  ];
  const results: { url: string; status: number; code: string | null }[] = [];
  for (const p of probes) {
    const r = await page.request.post(p.url, { data: p.body, headers: { "x-correlation-id": crypto.randomUUID() } });
    const j = await r.json().catch(() => null);
    results.push({ url: p.url.replace(/[0-9a-f-]{36}/, "{id}"), status: r.status(), code: j?.error?.code ?? null });
    expect(r.status(), `AUDITOR POST ${p.url}`).toBe(403);
  }
  fs.writeFileSync(path.join(OUT, "auditor-write-probes.json"), JSON.stringify(results, null, 2));
});

test("blocked AI action is refused with a clear message and logged (QA)", async ({ page }) => {
  await login(page, "qa");
  await page.goto("/en/ai/chat", { waitUntil: "load" });
  await page.getByLabel("Action").selectOption("APPROVE");
  await page.getByRole("button", { name: "Send request" }).click();
  const alert = page.locator('[role="alert"]').filter({ hasText: "Output refused" });
  await expect(alert).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: path.join(OUT, "blocked-action-en.png"), fullPage: true });

  await page.goto("/en/ai/feedback", { waitUntil: "load" });
  await expect(page.getByText("APPROVE").first()).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: path.join(OUT, "policy-events-en.png"), fullPage: true });
});

test("advisory chat session: start, ask, rate, close (QA)", async ({ page }) => {
  await login(page, "qa");
  await page.goto("/en/ai/chat", { waitUntil: "load" });
  await page.getByLabel("Session purpose").fill("Station 6C-1 evidence session (SIMULATED-6C1)");
  await page.getByRole("button", { name: "Start advisory session" }).click();
  await expect(page.getByText("Advisory session started")).toBeVisible({ timeout: 30000 });
  await page.getByLabel("Your question (at least 3 characters)").fill("What does the advisory engine cover?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("Answer text is not returned by the 6B API")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Useful", exact: true }).click();
  await expect(page.getByText("Rating recorded.")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Close session" }).click();
  await expect(page.getByText("Session closed.")).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: path.join(OUT, "chat-session-en.png"), fullPage: true });
});
