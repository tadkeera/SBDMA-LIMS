// Station 6C-2 browser evidence (owner file 39, M20). Role matrix ar/en for the 8 PG-OFF screens (8 x 12 x 2 = 192 rows),
// IndexedDB drafts with a real offline mode, server gate refusals with audit rows, AUDITOR write probes (403),
// AT-26 device revoke and the conflict decision flow. Simulated rows are kept (DEC-09). Credentials are read by helpers.ts
// and never printed. Outputs go to tests/evidence/w6-6c2/ only.
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { login, personaContext } from "../oq/helpers";

const OUT = path.resolve(__dirname, "../../../../tests/evidence/w6-6c2");
fs.mkdirSync(OUT, { recursive: true });

const OWNER = ["ANALYST", "RECEPTION_OFFICER"];
const ALL5 = ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"];
const BLOCKED = ["ESIGN", "APPROVE_RESULT", "ISSUE_COA", "CLOSE_OOS", "RBAC_CHANGE", "AUDIT_EXPORT"];

// Roles from the approved CSV "Roles allowed" column (docs/PAGE_SPEC_MASTER_APPROVED_173.csv), PG-OFF-* rows.
const SCREENS: { route: string; roles: string[] }[] = [
  { route: "/off/status", roles: ALL5 },
  { route: "/off/cache", roles: OWNER },
  { route: "/off/drafts", roles: OWNER },
  { route: "/off/queue", roles: ALL5 },
  { route: "/off/conflicts", roles: ["ANALYST", "RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"] },
  { route: "/off/failed", roles: ALL5 },
  { route: "/off/history", roles: ALL5 },
  { route: "/off/policy", roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
];

const PERSONA_ROLE: Record<string, string> = {
  admin: "SUPER_ADMIN", analyst: "ANALYST", qa: "QA_OFFICER", reception: "RECEPTION_OFFICER",
  dept: "DEPT_MANAGER", trainco: "TRAINING_COORDINATOR", instoff: "INSTRUMENT_OFFICER", inventory: "INVENTORY_OFFICER",
  tech: "TECH_REVIEWER", approver: "AUTH_APPROVER", labdir: "LAB_DIRECTOR", auditor: "AUDITOR",
};

const FORBIDDEN_RE = /لا تملك صلاحية|do not have permission/;
const APIERR_RE = /تعذر تحميل|Could not load/;

type Row = { persona: string; role: string; route: string; lang: string; status: number; dir: string | null; expectedAllowed: boolean; forbiddenShown: boolean; apiErrorShown: boolean; pass: boolean };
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

// Shared state between the serial flow tests (same worker, same run).
const S: { device?: string; fp?: string; probeQueueIds: string[]; conflictId?: string } = { probeQueueIds: [] };
const flowLog: Record<string, unknown> = {};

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
        const expectedAllowed = s.roles.includes(role);
        const dirOk = dir === (lang === "ar" ? "rtl" : "ltr");
        const stateOk = expectedAllowed ? !forbiddenShown : forbiddenShown;
        const pass = status === 200 && dirOk && stateOk;
        const row: Row = { persona, role, route: s.route, lang, status, dir, expectedAllowed, forbiddenShown, apiErrorShown, pass };
        personaRows.push(row);
        rows.push(row);
        if (!pass) console.log(`FAIL ${persona} ${lang} ${s.route} status=${status} dir=${dir} forbidden=${forbiddenShown}`);
      }
    }
    fs.writeFileSync(path.join(OUT, `matrix-${persona}.json`), JSON.stringify(personaRows, null, 2));
    expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
    expect(server5xx, "HTTP 5xx responses").toEqual([]);
    expect(personaRows.filter((r) => !r.pass), "failed matrix rows").toEqual([]);
  });
}

test.describe.serial("M20 flows", () => {
  test("IndexedDB drafts, offline mode, reload restore, sync to queue (ANALYST)", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "analyst");
    watch(page);
    const log: Record<string, unknown> = {};
    try {
      // 1. Register a device for this run (owner action on PG-OFF-STATUS).
      await page.goto("/en/off/status", { waitUntil: "load" });
      S.fp = `6C2-FP-${Date.now()}`;
      const reg = page.getByTestId("panel-Register device");
      await reg.locator('input[name="device_fingerprint"]').fill(S.fp);
      await reg.getByRole("button", { name: "Register" }).click();
      await expect(reg.getByRole("status")).toContainText("Done.", { timeout: 30000 });
      const devs = await api(ctx.request, "GET", "/api/v1/wf6/offline/devices");
      const mine = (devs.data as { device_id: string; device_fingerprint: string; device_status: string }[]).find((d) => d.device_fingerprint === S.fp);
      expect(mine?.device_status).toBe("ACTIVE");
      S.device = mine!.device_id;
      log.device_registered = { status: "ACTIVE", device_prefix: S.device.slice(0, 8) };

      // 2. Drafts page: a blocked operation is refused and never saved.
      await page.goto("/en/off/drafts", { waitUntil: "load" });
      const form = page.getByTestId("draft-form");
      const fill = async (entity: string, id: string, op: string, ref = "6C-2 probe (SIMULATED-6C2)") => {
        await form.locator('input[name="entity_type"]').fill(entity);
        await form.locator('input[name="entity_id"]').fill(id);
        await form.locator('select[name="operation"]').selectOption(op);
        await form.locator('input[name="payload_ref"]').fill(ref);
        await form.getByRole("button", { name: "Save local draft" }).click();
      };
      await fill("ELN_NOTE", "6C2-ESIGN-ONLINE", "ESIGN");
      await expect(page.getByTestId("panel-msg")).toContainText("prohibited offline (ADR-006)");
      await expect(page.getByText("Drafts on this device (0)")).toBeVisible();
      log.blocked_online = { op: "ESIGN", result: "refused locally, nothing stored" };

      // 3. Allowed draft while online.
      await fill("ELN_NOTE", "6C2-NOTE-A", "RECORD_NOTE");
      await expect(page.getByTestId("panel-msg")).toContainText("Saved as a local, unapproved draft");
      await expect(page.getByText("Drafts on this device (1)")).toBeVisible();

      // 4. Real offline mode: connection state changes, an allowed draft is saved, a blocked one is refused.
      await ctx.setOffline(true);
      await expect(page.getByTestId("connection-state")).toContainText("Offline");
      await expect(page.getByRole("button", { name: "Sync ready drafts" })).toBeDisabled();
      await fill("ELN_NOTE", "6C2-NOTE-B-OFFLINE", "RECORD_NOTE");
      await expect(page.getByText("Drafts on this device (2)")).toBeVisible();
      await fill("ELN_NOTE", "6C2-CLOSE-OOS-OFFLINE", "CLOSE_OOS");
      await expect(page.getByTestId("panel-msg")).toContainText("prohibited offline (ADR-006)");
      await expect(page.getByText("Drafts on this device (2)")).toBeVisible();
      log.offline = { connection: "Offline", allowed_saved: 2, blocked_op: "CLOSE_OOS", blocked_saved: false };

      // 5. Back online and reload: drafts are restored from IndexedDB, not from the server.
      await ctx.setOffline(false);
      await page.reload({ waitUntil: "load" });
      await expect(page.getByText("Drafts on this device (2)")).toBeVisible({ timeout: 30000 });
      log.restored_after_reload = 2;

      // 6. Mark ready, choose the device, sync to the queue (POST /api/v1/wf6/offline/queue).
      while ((await page.getByRole("button", { name: "Mark ready" }).count()) > 0) {
        await page.getByRole("button", { name: "Mark ready" }).first().click();
        await page.waitForTimeout(150);
      }
      await page.getByTestId("device-select").selectOption(S.device!);
      await page.getByRole("button", { name: "Sync ready drafts" }).click();
      await expect(page.getByTestId("panel-msg")).toContainText("2 draft(s) sent to the sync queue", { timeout: 30000 });
      const q = await api(ctx.request, "GET", `/api/v1/wf6/offline/queue?device_id=${S.device}`);
      const ours = (q.data as { entity_id: string; status: string; id: string }[]).filter((x) => x.entity_id.startsWith("6C2-NOTE-"));
      expect(ours.length).toBe(2);
      S.probeQueueIds.push(...ours.map((x) => x.id));
      log.synced = { queue_items: ours.length, statuses: ours.map((x) => x.status) };
      log.sent_drafts_shown = await page.getByText("Sent", { exact: true }).count();
      await page.screenshot({ path: path.join(OUT, "drafts-after-sync-en.png"), fullPage: true });
      expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
      expect(server5xx, "HTTP 5xx responses").toEqual([]);
    } finally {
      flowLog.idb_offline_sync = log;
      await ctx.close();
    }
  });

  test("server gate: six prohibited operations are refused, and each refusal is audited (ANALYST, QA)", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "analyst");
    watch(page);
    const log: Record<string, unknown> = {};
    try {
      // UI gate check (PG-OFF-QUEUE). The browser sends the blocked operation with offline=true.
      await page.goto("/en/off/queue", { waitUntil: "load" });
      await page.getByTestId("gate-check").getByTestId("device-select").selectOption(S.device!);
      await page.getByTestId("gate-op").selectOption("APPROVE_RESULT");
      await page.getByTestId("gate-check").getByRole("button", { name: "Run gate check" }).click();
      await expect(page.getByTestId("gate-check").getByRole("alert")).toContainText("prohibited in offline mode", { timeout: 30000 });
      log.ui_gate_check = "refused: This operation is prohibited in offline mode.";

      // API: all six blocked operations with offline=true. Never 200.
      const withFlag: Record<string, unknown>[] = [];
      for (const op of BLOCKED) {
        const r = await api(ctx.request, "POST", "/api/v1/wf6/offline/queue", {
          device_id: S.device, entity_type: "GATE_CHECK", entity_id: `6C2-${op}`, operation: op,
          idempotency_key: crypto.randomUUID(), client_version: "6C2", offline: true,
        });
        withFlag.push({ op, http: r.status, code: r.code });
        expect(r.status, `offline=true ${op}`).toBe(403);
        expect(r.code, `offline=true ${op}`).toBe("OFFLINE_OPERATION_PROHIBITED");
      }
      log.api_offline_true = withFlag;

      // API: offline=false is not a bypass. Never 200 either.
      const noFlag: Record<string, unknown>[] = [];
      for (const op of BLOCKED) {
        const r = await api(ctx.request, "POST", "/api/v1/wf6/offline/queue", {
          device_id: S.device, entity_type: "GATE_CHECK", entity_id: `6C2-NF-${op}`, operation: op,
          idempotency_key: crypto.randomUUID(), client_version: "6C2", offline: false,
        });
        noFlag.push({ op, http: r.status, code: r.code });
        expect(r.status, `offline=false ${op}`).not.toBe(200);
      }
      log.api_offline_false = noFlag;

      // The refusals are visible in PG-OFF-HISTORY to QA_OFFICER (who sees all devices).
      const qa = await personaContext(browser, "qa");
      await qa.page.goto("/en/off/history", { waitUntil: "load" });
      await expect(qa.page.getByText("OFFLINE_OPERATION_PROHIBITED").first()).toBeVisible({ timeout: 30000 });
      await qa.page.screenshot({ path: path.join(OUT, "history-qa-en.png"), fullPage: true });
      log.visible_to_qa = true;
      await qa.ctx.close();

      // Observed, not asserted: does the owner see their own refusal? (GAP-6C2-14: gate rows carry no device_id.)
      await page.goto("/en/off/history", { waitUntil: "load" });
      log.visible_to_analyst = (await page.getByText("OFFLINE_OPERATION_PROHIBITED").count()) > 0;
      expect(rest, "requests to /rest/v1/ from the browser").toEqual([]);
      expect(server5xx, "HTTP 5xx responses").toEqual([]);
    } finally {
      flowLog.server_gate = log;
      await ctx.close();
    }
  });

  test("AT-26 device revoke and the conflict decision flow", async ({ browser }) => {
    const { ctx: aCtx } = await personaContext(browser, "analyst");
    const { ctx: qCtx } = await personaContext(browser, "qa");
    const log: Record<string, unknown> = {};
    try {
      // AT-26: a second device is registered, then revoked by QA_OFFICER. Its later sync is refused.
      const fp2 = `6C2-REVOKE-${Date.now()}`;
      await api(aCtx.request, "POST", "/api/v1/wf6/offline/devices", { device_fingerprint: fp2 });
      const devs = await api(aCtx.request, "GET", "/api/v1/wf6/offline/devices");
      const d2 = (devs.data as { device_id: string; device_fingerprint: string }[]).find((d) => d.device_fingerprint === fp2)!.device_id;
      const rv = await api(qCtx.request, "POST", `/api/v1/wf6/offline/devices/${d2}/revoke`, {});
      expect(rv.status).toBe(200);
      const after = await api(aCtx.request, "POST", "/api/v1/wf6/offline/queue", {
        device_id: d2, entity_type: "NOTE", entity_id: "6C2-AT26", operation: "RECORD_NOTE", idempotency_key: crypto.randomUUID(), offline: false,
      });
      expect(after.status).not.toBe(200);
      log.at26 = { revoke_http: rv.status, sync_after_revoke_http: after.status, code: after.code };

      // Conflict flow: queue item -> CONFLICT result -> propose (ANALYST) -> decide (QA_OFFICER).
      const enq = await api(aCtx.request, "POST", "/api/v1/wf6/offline/queue", {
        device_id: S.device, entity_type: "NOTE", entity_id: "6C2-CONFLICT", operation: "RECORD_NOTE",
        idempotency_key: crypto.randomUUID(), client_version: "v1", offline: true,
      });
      expect(enq.status).toBe(201);
      const qid = (enq.data as { queue_item_id: string }).queue_item_id;
      const res = await api(aCtx.request, "POST", `/api/v1/wf6/offline/queue/${qid}/result`, { outcome: "CONFLICT", server_version: "v2", detail: "6C-2 probe" });
      expect(res.status).toBe(200);
      const conf = await api(aCtx.request, "GET", "/api/v1/wf6/offline/conflicts");
      const c = (conf.data as { id: string; queue_item_id: string }[]).find((x) => x.queue_item_id === qid);
      expect(c).toBeTruthy();
      S.conflictId = c!.id;
      const prop = await api(aCtx.request, "POST", `/api/v1/wf6/offline/conflicts/${S.conflictId}/propose`, { resolution: "KEEP_SERVER" });
      expect(prop.status).toBe(200);
      const decByAnalyst = await api(aCtx.request, "POST", `/api/v1/wf6/offline/conflicts/${S.conflictId}/decision`, { decision: "APPROVED" });
      const dec = await api(qCtx.request, "POST", `/api/v1/wf6/offline/conflicts/${S.conflictId}/decision`, { decision: "APPROVED" });
      expect(dec.status).toBe(200);
      const fin = await api(qCtx.request, "GET", "/api/v1/wf6/offline/conflicts");
      const f = (fin.data as { id: string; resolution_status: string }[]).find((x) => x.id === S.conflictId);
      log.conflict = { result_http: res.status, propose_http: prop.status, decision_by_analyst_http: decByAnalyst.status, decision_by_qa_http: dec.status, final_status: f?.resolution_status ?? null };
      flowLog.at26_and_conflict = log;
    } finally {
      await aCtx.close();
      await qCtx.close();
    }
  });
  test("AUDITOR: read-only screens and write probes on real objects return 403", async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, "auditor");
    const { ctx: aCtx } = await personaContext(browser, "analyst");
    watch(page);
    try {
      await page.goto("/en/off/queue", { waitUntil: "load" });
      const gateShown = await page.getByTestId("gate-check").count();
      await page.goto("/en/off/failed", { waitUntil: "load" });
      const retryShown = await page.getByText("Retry (same idempotency key)").count();

      // Real objects, so each probe reaches the write path (not a not-found refusal).
      // 1. An open conflict (queue item -> CONFLICT result).
      const e1 = await api(aCtx.request, "POST", "/api/v1/wf6/offline/queue", { device_id: S.device, entity_type: "NOTE", entity_id: "6C2-AUD-CONF", operation: "RECORD_NOTE", idempotency_key: crypto.randomUUID(), client_version: "v1", offline: true });
      const q1 = (e1.data as { queue_item_id: string }).queue_item_id;
      await api(aCtx.request, "POST", `/api/v1/wf6/offline/queue/${q1}/result`, { outcome: "CONFLICT", server_version: "v2", detail: "6C-2 AUDITOR probe" });
      const conf = await api(aCtx.request, "GET", "/api/v1/wf6/offline/conflicts");
      const openConflict = (conf.data as { id: string; queue_item_id: string }[]).find((x) => x.queue_item_id === q1)!.id;
      // 2. A FAILED queue item (FAILED_TRANSIENT result) for the retry probe.
      const e2 = await api(aCtx.request, "POST", "/api/v1/wf6/offline/queue", { device_id: S.device, entity_type: "NOTE", entity_id: "6C2-AUD-FAIL", operation: "RECORD_NOTE", idempotency_key: crypto.randomUUID(), client_version: "v1", offline: true });
      const q2 = (e2.data as { queue_item_id: string }).queue_item_id;
      await api(aCtx.request, "POST", `/api/v1/wf6/offline/queue/${q2}/result`, { outcome: "FAILED_TRANSIENT", detail: "6C-2 AUDITOR probe" });
      // 3. A throwaway device for the revoke probe.
      const fp3 = `6C2-AUD-DEV-${Date.now()}`;
      await api(aCtx.request, "POST", "/api/v1/wf6/offline/devices", { device_fingerprint: fp3 });
      const devs = await api(aCtx.request, "GET", "/api/v1/wf6/offline/devices");
      const throwaway = (devs.data as { device_id: string; device_fingerprint: string }[]).find((d) => d.device_fingerprint === fp3)!.device_id;

      const probeList: [string, unknown, string][] = [
        ["/api/v1/wf6/offline/queue", { device_id: S.device, entity_type: "PROBE", entity_id: "6C2-AUD", operation: "RECORD_NOTE", idempotency_key: crypto.randomUUID(), offline: false }, "POST /offline/queue"],
        ["/api/v1/wf6/offline/devices", { device_fingerprint: "6C2-AUDITOR-PROBE" }, "POST /offline/devices"],
        ["/api/v1/wf6/offline/policies", { role_code: "ANALYST", operation: "RECORD_NOTE", data_class: "PROBE", offline_mode: "READ_CACHE", max_age: 60, wipe_on_logout: true }, "POST /offline/policies"],
        [`/api/v1/wf6/offline/conflicts/${openConflict}/propose`, { resolution: "KEEP_SERVER" }, "POST /offline/conflicts/{id}/propose (open conflict)"],
        [`/api/v1/wf6/offline/conflicts/${openConflict}/decision`, { decision: "APPROVED" }, "POST /offline/conflicts/{id}/decision (open conflict)"],
        [`/api/v1/wf6/offline/queue/${q2}/retry`, {}, "POST /offline/queue/{id}/retry (FAILED item)"],
        [`/api/v1/wf6/offline/devices/${throwaway}/revoke`, {}, "POST /offline/devices/{id}/revoke"],
      ];
      const probes: { route: string; status: number; code: string | null }[] = [];
      for (const [url, body, label] of probeList) {
        const r = await api(ctx.request, "POST", url, body);
        probes.push({ route: label, status: r.status, code: r.code });
        expect(r.status, `AUDITOR ${label}`).toBe(403);
      }
      fs.writeFileSync(path.join(OUT, "auditor-write-probes.json"), JSON.stringify({ gate_check_panel_count: gateShown, retry_panel_count: retryShown, probes }, null, 2));
      flowLog.auditor = { gate_check_panel_count: gateShown, retry_panel_count: retryShown, probes_all_403: probes.every((p) => p.status === 403), probes };
      expect(gateShown).toBe(0);
      expect(retryShown).toBe(0);
      expect(rest).toEqual([]);
    } finally {
      await ctx.close();
      await aCtx.close();
    }
  });

});

test.afterAll(() => {
  fs.writeFileSync(path.join(OUT, "flows.json"), JSON.stringify(flowLog, null, 2));
  fs.writeFileSync(path.join(OUT, "matrix-all.json"), JSON.stringify(rows, null, 2));
  fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify({
    matrix_rows: rows.length, matrix_pass: rows.filter((r) => r.pass).length,
    rest_v1_requests: rest.length, http_5xx: server5xx.length,
    api_refused_on_allowed_pages: rows.filter((r) => r.expectedAllowed && r.apiErrorShown).map((r) => `${r.persona} ${r.lang} ${r.route}`),
  }, null, 2));
});
