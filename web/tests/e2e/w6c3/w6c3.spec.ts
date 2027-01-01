// Station 6C-3 browser evidence (owner files 40 and 41, M21 validation screens PG-VAL-*, DEC-108).
// Role matrix ar/en for the 13 PG-VAL screens (13 x 12 x 2 = 312 rows), server-side SoD refusals (SELF_APPROVAL_FORBIDDEN),
// the chain build (project, document, requirement, risk, trace), the evidence checksum, AUDITOR write probes, the summary.
// Simulated rows are kept (DEC-09). Credentials are read by helpers.ts and never printed. Outputs go to tests/evidence/w6-6c3/ only.
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { login, personaContext } from "../oq/helpers";

const OUT = path.resolve(__dirname, "../../../../tests/evidence/w6-6c3");
fs.mkdirSync(OUT, { recursive: true });
const FIX = JSON.parse(fs.readFileSync(path.join(OUT, "fixtures.json"), "utf8")) as {
  personas: Record<string, string>;
  usernames: Record<string, string>;
  document: { id: string; type: string };
};
const API = "/api/v1/wf6/validation";

// Roles from the approved CSV "Roles allowed" column (docs/PAGE_SPEC_MASTER_APPROVED_173.csv, PG-VAL-* rows, lines 142-154).
const SCREENS: { route: string; roles: string[] }[] = [
  { route: "/val/project", roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"] },
  { route: "/val/urs", roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/fs", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/ds", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
  { route: "/val/risk", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/trace", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/protocols", roles: ["SUPER_ADMIN", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/iq", roles: ["SUPER_ADMIN", "QA_OFFICER", "AUDITOR"] },
  { route: "/val/oq", roles: ["QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
  { route: "/val/pq", roles: ["QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "AUDITOR"] },
  { route: "/val/evidence", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
  { route: "/val/change", roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { route: "/val/summary", roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"] },
];

const PERSONA_ROLE: Record<string, string> = {
  admin: "SUPER_ADMIN", analyst: "ANALYST", qa: "QA_OFFICER", reception: "RECEPTION_OFFICER",
  dept: "DEPT_MANAGER", trainco: "TRAINING_COORDINATOR", instoff: "INSTRUMENT_OFFICER", inventory: "INVENTORY_OFFICER",
  tech: "TECH_REVIEWER", approver: "AUTH_APPROVER", labdir: "LAB_DIRECTOR", auditor: "AUDITOR",
};

const FORBIDDEN_RE = /لا تملك صلاحية|do not have permission/;
const APIERR_RE = /تعذر تحميل|Could not load/;
const ONLINE_RE = /أونلاين فقط|Online only/;

type Row = { persona: string; role: string; route: string; lang: string; status: number; dir: string | null; expectedAllowed: boolean; forbiddenShown: boolean; apiErrorShown: boolean; onlineShown: boolean; pass: boolean };
const rows: Row[] = [];
const rest: string[] = [];
const server5xx: string[] = [];

function watch(page: Page) {
  page.on("request", (r) => { if (r.url().includes("/rest/v1/")) rest.push(r.method() + " " + new URL(r.url()).pathname); });
  page.on("response", (r) => { if (r.status() >= 500) server5xx.push(r.status() + " " + new URL(r.url()).pathname); });
}

const H = () => ({ "x-correlation-id": crypto.randomUUID() });

async function api(req: APIRequestContext, method: "GET" | "POST", url: string, body?: unknown) {
  const r = method === "GET" ? await req.get(url, { headers: H() }) : await req.post(url, { data: body ?? {}, headers: H() });
  const j = await r.json().catch(() => null);
  return { status: r.status(), ok: r.ok() && !!j?.ok, code: (j?.error?.code ?? null) as string | null, data: j?.data ?? null };
}

// The save RPCs return the new id as a plain uuid string in data.
const idOf = (d: unknown): string => (typeof d === "string" ? d : String((d as { id?: string })?.id ?? ""));

const S: Record<string, string> = {};
const flow: Record<string, unknown> = {};
const probes: Record<string, unknown>[] = [];
const ts = Date.now().toString(36);

// ---------- 1. Role matrix: 13 screens x 12 personas x ar/en ----------
for (const [persona, role] of Object.entries(PERSONA_ROLE)) {
  test(`role matrix ar/en: ${persona} (${role})`, async ({ page }) => {
    watch(page);
    const personaRows: Row[] = [];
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
        const onlineShown = (await page.getByTestId("online-only").filter({ hasText: ONLINE_RE }).count()) > 0;
        const expectedAllowed = s.roles.includes(role);
        const dirOk = dir === (lang === "ar" ? "rtl" : "ltr");
        const stateOk = expectedAllowed ? !forbiddenShown : forbiddenShown;
        const pass = status === 200 && dirOk && stateOk && (!expectedAllowed || onlineShown);
        const row: Row = { persona, role, route: s.route, lang, status, dir, expectedAllowed, forbiddenShown, apiErrorShown, onlineShown, pass };
        personaRows.push(row);
        rows.push(row);
        if (!pass) console.log(`FAIL ${persona} ${lang} ${s.route} status=${status} dir=${dir} forbidden=${forbiddenShown} online=${onlineShown}`);
      }
    }
    fs.writeFileSync(path.join(OUT, `matrix-${persona}.json`), JSON.stringify(personaRows, null, 2));
    expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
    expect(server5xx, "HTTP 5xx responses").toEqual([]);
    expect(personaRows.filter((r) => !r.pass), "failed matrix rows").toEqual([]);
  });
}

// ---------- 2. Flows (serial, server-side and browser) ----------
test.describe.serial("M21 flows", () => {
  test("chain build: project, URS document, requirement, risk, trace link (QA_OFFICER)", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "qa");
    watch(page);
    try {
      const p = await api(ctx.request, "POST", `${API}/projects`, {
        system_name: `6C3-SYS-${ts}`, scope: "6C-3 chain probe (SIMULATED-6C3)", environment: "staging", owner_id: FIX.personas.qa,
      });
      expect(p.ok, "project save").toBe(true);
      S.project = idOf(p.data);

      const d = await api(ctx.request, "POST", `${API}/documents`, {
        project_id: S.project, doc_type: "URS", version_label: `v0.${ts}`, status: "Draft",
      });
      expect(d.ok, "URS document save").toBe(true);
      S.urs = idOf(d.data);

      const r = await api(ctx.request, "POST", `${API}/requirements`, {
        doc_id: S.urs, requirement_text: `6C-3 requirement ${ts}`, risk_level: "HIGH", source_ref: "6C3-PROBE",
      });
      expect(r.ok, "requirement save").toBe(true);
      S.req = idOf(r.data);

      const k = await api(ctx.request, "POST", `${API}/risks`, {
        requirement_id: S.req, hazard: "Result mix-up", severity: 3, probability: 2, detectability: 2, initial_class: "HIGH",
        mitigation: "Barcode check", required_test_level: "OQ", residual_class: "LOW",
      });
      expect(k.ok, "risk save").toBe(true);
      S.risk = idOf(k.data);

      const t = await api(ctx.request, "POST", `${API}/trace-links`, { requirement_id: S.req, design_ref: "6C3-DS-RLS" });
      expect(t.ok, "trace link").toBe(true);

      const m = await api(ctx.request, "GET", `${API}/trace-matrix`);
      const linked = (m.data as { req_id: string; design_ref: string | null }[]).filter((x) => x.req_id === S.req);
      expect(linked.length, "requirement visible in the trace matrix").toBeGreaterThan(0);
      flow.chain = { project: S.project.slice(0, 8), document: S.urs.slice(0, 8), requirement: S.req.slice(0, 8), risk: S.risk.slice(0, 8), trace_rows: linked.length };

      await page.goto("/en/val/trace", { waitUntil: "load" });
      await expect(page.getByText(`6C-3 requirement ${ts}`)).toBeVisible({ timeout: 30000 });
      await page.screenshot({ path: path.join(OUT, "trace-en.png"), fullPage: true });
      expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
      expect(server5xx, "HTTP 5xx responses").toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  test("SoD document: creator refused (403 SELF_APPROVAL_FORBIDDEN); independent acceptance is PARTIAL (only one QA_OFFICER persona)", async ({ browser }) => {
    const qa = await personaContext(browser, "qa");
    const ap = await personaContext(browser, "approver");
    watch(qa.page);
    try {
      const d = await api(qa.ctx.request, "POST", `${API}/documents`, { project_id: S.project, doc_type: "FS", version_label: `fs-${ts}`, status: "Draft" });
      expect(d.ok).toBe(true);
      S.fs = idOf(d.data);
      const self = await api(qa.ctx.request, "POST", `${API}/documents/${S.fs}/approve`, {});
      expect(self.status, "creator self approval").toBe(403);
      expect(self.code).toBe("SELF_APPROVAL_FORBIDDEN");
      // The database allows only QA_OFFICER to approve a non-VSR document, so an AUTH_APPROVER is refused by the role gate.
      const other = await api(ap.ctx.request, "POST", `${API}/documents/${S.fs}/approve`, {});
      expect(other.status, "AUTH_APPROVER on an FS document").toBe(403);
      flow.sod_document = {
        creator_self: { status: self.status, code: self.code },
        auth_approver_role_gate: { status: other.status, code: other.code },
        independent_acceptance: "PARTIAL: needs a second QA_OFFICER persona; the demo set has one",
      };
    } finally {
      await qa.ctx.close();
      await ap.ctx.close();
    }
  });

  test("SoD test: executor refused (403), independent approver accepted (200)", async ({ browser }) => {
    const qa = await personaContext(browser, "qa");
    const ap = await personaContext(browser, "approver");
    try {
      const t = await api(qa.ctx.request, "POST", `${API}/tests`, {
        phase: "OQ", protocol_ref: `6C3-${ts}`, test_case_id: `TC-6C3-${ts}`, expected: "Alarm on overflow", actual: "Alarm on overflow", status: "Pass",
      });
      expect(t.ok, "OQ test save").toBe(true);
      S.oq = idOf(t.data);
      const self = await api(qa.ctx.request, "POST", `${API}/tests/${S.oq}/approve`, {});
      expect(self.status, "executor self approval").toBe(403);
      expect(self.code).toBe("SELF_APPROVAL_FORBIDDEN");
      const ok = await api(ap.ctx.request, "POST", `${API}/tests/${S.oq}/approve`, {});
      expect(ok.status, "independent test approval").toBe(200);
      flow.sod_test = { self: { status: self.status, code: self.code }, independent: { status: ok.status } };
    } finally {
      await qa.ctx.close();
      await ap.ctx.close();
    }
  });

  test("SoD change: requester refused (403), independent decider accepted (200)", async ({ browser }) => {
    const qa = await personaContext(browser, "qa");
    const ap = await personaContext(browser, "approver");
    try {
      const c = await api(qa.ctx.request, "POST", `${API}/changes`, { title: `6C3 change ${ts}`, reason: "probe", impact: "probe", risk: "LOW" });
      expect(c.ok, "change submit").toBe(true);
      S.change = idOf(c.data);
      const self = await api(qa.ctx.request, "POST", `${API}/changes/${S.change}/decision`, { decision: "Approved" });
      expect(self.status, "requester self decision").toBe(403);
      expect(self.code).toBe("SELF_APPROVAL_FORBIDDEN");
      const ok = await api(ap.ctx.request, "POST", `${API}/changes/${S.change}/decision`, { decision: "Approved" });
      expect(ok.status, "independent decision").toBe(200);
      flow.sod_change = { self: { status: self.status, code: self.code }, independent: { status: ok.status } };
    } finally {
      await qa.ctx.close();
      await ap.ctx.close();
    }
  });

  test("risk SoD: assessor refused (403). A second QA_OFFICER is not available, so the accepting side is PARTIAL", async ({ browser }) => {
    const qa = await personaContext(browser, "qa");
    try {
      const self = await api(qa.ctx.request, "POST", `${API}/risks/${S.risk}/approve`, {});
      expect(self.status, "assessor self approval").toBe(403);
      expect(self.code).toBe("SELF_APPROVAL_FORBIDDEN");
      flow.sod_risk = { self: { status: self.status, code: self.code }, independent: "PARTIAL: only one QA_OFFICER persona exists in the demo set" };
    } finally {
      await qa.ctx.close();
    }
  });

  test("evidence: invalid checksum refused (422), valid SHA-256 registered (201) against a real documents row", async ({ browser }) => {
    const qa = await personaContext(browser, "qa");
    try {
      const bad = await api(qa.ctx.request, "POST", `${API}/evidence`, { test_id: S.oq, file_id: FIX.document.id, checksum: "xyz" });
      expect(bad.status).toBe(422);
      const good = "a".repeat(63) + "f";
      const ok = await api(qa.ctx.request, "POST", `${API}/evidence`, { test_id: S.oq, file_id: FIX.document.id, checksum: good });
      expect(ok.status, "valid checksum").toBe(201);
      const list = await api(qa.ctx.request, "GET", `${API}/evidence?test_id=${S.oq}`);
      expect((list.data as unknown[]).length).toBeGreaterThan(0);
      flow.evidence = { bad_checksum: { status: bad.status, code: bad.code }, valid_checksum: { status: ok.status, rows_for_test: (list.data as unknown[]).length } };
    } finally {
      await qa.ctx.close();
    }
  });

  test("UI: self approval shows the refusal in the panel (QA_OFFICER, PG-VAL-OQ)", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "qa");
    watch(page);
    try {
      const t = await api(ctx.request, "POST", `${API}/tests`, {
        phase: "OQ", protocol_ref: `6C3-UI-${ts}`, test_case_id: `TC-UI-${ts}`, expected: "Pass", actual: "Pass", status: "Pass",
      });
      expect(t.ok).toBe(true);
      await page.goto("/en/val/oq", { waitUntil: "load" });
      const panel = page.getByTestId("panel-Approve an OQ result");
      await panel.locator('input[placeholder="UUID"]').fill(idOf(t.data));
      await panel.getByRole("button", { name: "Approve" }).click();
      await expect(panel.getByRole("alert")).toContainText("cannot approve it", { timeout: 30000 });
      await page.screenshot({ path: path.join(OUT, "oq-self-approval-en.png"), fullPage: true });
      flow.ui_self_approval = { panel: "PG-VAL-OQ Approve an OQ result", shown: "The creator of a record cannot approve it." };
      expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  test("AUDITOR write probes: every M21 write refused with 403 (valid bodies, so the role check is reached)", async ({ browser }) => {
    const { ctx } = await personaContext(browser, "auditor");
    try {
      const calls: [string, string, unknown][] = [
        ["POST", `${API}/projects`, { system_name: "probe", scope: "probe", environment: "staging", owner_id: FIX.personas.qa }],
        ["POST", `${API}/documents`, { project_id: S.project, doc_type: "URS", version_label: "probe" }],
        ["POST", `${API}/requirements`, { doc_id: S.urs, requirement_text: "probe", risk_level: "HIGH" }],
        ["POST", `${API}/risks`, { requirement_id: S.req, hazard: "probe", severity: 1, probability: 1, detectability: 1, initial_class: "LOW", mitigation: "probe", required_test_level: "OQ", residual_class: "LOW" }],
        ["POST", `${API}/tests`, { phase: "IQ", protocol_ref: "probe", test_case_id: "probe", expected: "probe", status: "Planned" }],
        ["POST", `${API}/evidence`, { test_id: S.oq, file_id: FIX.document.id, checksum: "a".repeat(64) }],
        ["POST", `${API}/changes`, { title: "probe", reason: "probe", impact: "probe", risk: "LOW" }],
        ["POST", `${API}/trace-links`, { requirement_id: S.req }],
        ["POST", `${API}/deviations`, { project_id: S.project, description: "probe", severity: "Minor" }],
      ];
      for (const [m, u, b] of calls) {
        const r = await api(ctx.request, m as "POST", u, b);
        probes.push({ url: u.replace(API, ""), http: r.status, code: r.code });
        expect(r.status, `AUDITOR ${u}`).toBe(403);
      }
      fs.writeFileSync(path.join(OUT, "auditor-write-probes.json"), JSON.stringify(probes, null, 2));
      flow.auditor_probes = { total: probes.length, all_403: probes.every((p) => p.http === 403) };
    } finally {
      await ctx.close();
    }
  });

  test("summary: read-only figures, QA_SignOff shown as pending, no sign-off control", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "qa");
    watch(page);
    try {
      const s = await api(ctx.request, "GET", `${API}/summary?project_id=${S.project}`);
      expect(s.status).toBe(200);
      await page.goto(`/en/val/summary?project=${S.project}`, { waitUntil: "load" });
      await expect(page.getByTestId("qa-signoff")).toContainText("Pending Human QA Sign-Off");
      await page.screenshot({ path: path.join(OUT, "summary-en.png"), fullPage: true });
      flow.summary = { keys: Object.keys(s.data as object), qa_signoff: "Pending Human QA Sign-Off (empty, no write path)" };
      expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
      expect(server5xx, "HTTP 5xx responses").toEqual([]);
    } finally {
      await ctx.close();
    }
  });
});

test.afterAll(() => {
  // Summary files for the report. Counts are derived from the run; nothing is invented.
  const matrix = { total: rows.length, pass: rows.filter((r) => r.pass).length, ar: rows.filter((r) => r.lang === "ar").length, en: rows.filter((r) => r.lang === "en").length, rtl: rows.filter((r) => r.dir === "rtl").length, ltr: rows.filter((r) => r.dir === "ltr").length };
  fs.writeFileSync(path.join(OUT, "matrix-all.json"), JSON.stringify(rows, null, 2));
  fs.writeFileSync(path.join(OUT, "flows-m21.json"), JSON.stringify({ flows: flow, matrix, rest_requests: rest, server_5xx: server5xx }, null, 2));
});
