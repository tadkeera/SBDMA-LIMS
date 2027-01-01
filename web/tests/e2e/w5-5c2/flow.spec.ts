// Station 5C-2 (DEC-97): browser flow for M22 and M23, with server refusals and zero /rest/v1/ requests.
// Every record written here is tagged SIMULATED-5C2 and is kept (DEC-09: no hard delete).
// Evidence: tests/evidence/w5-5c2/flow_5c2.json (no credentials, no session tokens).
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { personaContext, evidenceDir, SOP_FIXTURE_USER_ID, login, type Persona } from './helpers';

type Step = { step: string; ok: boolean; [k: string]: unknown };
const steps: Step[] = [];
const failures: string[] = [];
let restTotal = 0;
const relogins: string[] = [];
const rec = (step: string, ok: boolean, detail: Record<string, unknown> = {}) => {
  steps.push({ step, ok, ...detail });
  if (!ok) failures.push(step);
};

const stamp = Date.now();
const LABEL = `SIM-5C2-${stamp}`;
const CONTENT = `SIMULATED 5C2 ${stamp}`;
const CONTENT_HASH = crypto.createHash('sha256').update(CONTENT).digest('hex');

// One signed-in context per persona, kept open for the whole flow and closed at the end.
const open = new Map<Persona, { ctx: BrowserContext; page: Page; restHits: string[] }>();
async function as(browser: Browser, who: Persona) {
  let s = open.get(who);
  if (!s) {
    s = await personaContext(browser, who);
    open.set(who, s);
  }
  return s;
}
async function go(who: Persona, browser: Browser, path: string) {
  const s = await as(browser, who);
  await s.page.goto(path, { waitUntil: 'load', timeout: 60_000 });
  if (/\/auth\/login/.test(s.page.url())) {
    relogins.push(`${who} ${path}`);
    await login(s.page, who);
    await s.page.goto(path, { waitUntil: 'load', timeout: 60_000 });
  }
  await s.page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  return s.page;
}
async function api(who: Persona, browser: Browser, method: 'GET' | 'POST', url: string, data?: unknown) {
  const s = await as(browser, who);
  const r = method === 'GET' ? await s.ctx.request.get(url) : await s.ctx.request.post(url, { data: data ?? {} });
  const json = await r.json().catch(() => null);
  // Success bodies are { ok, data, correlation_id }; refusals carry error.code in the same envelope.
  return { status: r.status(), body: json?.data ?? null, json };
}

test.describe.serial('Station 5C-2 flow (SIMULATED-5C2)', () => {
  test('QA, reviewer, training coordinator and refusals, with zero /rest/v1/', async ({ browser }) => {
    test.setTimeout(3_000_000);
    try {
      // 1. QA_OFFICER creates a new version of an existing document (PG-DOC-CONTROL).
      const docsRes = await api('qa', browser, 'GET', '/api/v1/wf5/documents');
      const docs = (docsRes.body ?? []) as { id: string; title: string }[];
      const docId = docs[0]?.id ?? '';
      rec('qa: document list readable', docsRes.status === 200 && docId !== '', { status: docsRes.status, count: docs.length });

      let page = await go('qa', browser, '/en/doc/control');
      await page.selectOption('select[name=doc]', docId);
      await page.fill('input[name=version_label]', LABEL);
      await page.fill('input[name=storage_key]', `sim://5c2/${stamp}.txt`);
      await page.setInputFiles('input[name=file]', { name: 'sim.txt', mimeType: 'text/plain', buffer: Buffer.from(CONTENT) });
      await page.waitForFunction(() => /^[0-9a-f]{64}$/.test((document.querySelector('input[name=content_hash]') as HTMLInputElement)?.value ?? ''), null, { timeout: 30_000 });
      const browserHash = await page.inputValue('input[name=content_hash]');
      rec('qa: browser SHA-256 equals the expected digest', browserHash === CONTENT_HASH, { expected: CONTENT_HASH.slice(0, 8) + '…', got: browserHash.slice(0, 8) + '…' });
      await page.fill('input[name=reason]', 'SIMULATED-5C2 flow test version');
      await page.locator('#f-version button[type=submit]').click();
      await expect(page.getByRole('status').filter({ hasText: /Version created|تم إنشاء الإصدار/ })).toBeVisible({ timeout: 30_000 });
      const vres = await api('qa', browser, 'GET', `/api/v1/wf5/documents/${docId}/versions`);
      const created = (vres.body as { id: string; version_label: string; content_hash: string }[]).find((v) => v.version_label === LABEL);
      rec('qa: version created and stored with the hash', !!created && created.content_hash === CONTENT_HASH, { found: !!created });
      const versionId = created?.id ?? '';

      // 2. The version is visible in PG-DOC-LIBRARY for the QA_OFFICER.
      page = await go('qa', browser, '/en/doc/library');
      await page.selectOption('select[name=doc]', docId);
      const libOk = await expect(page.locator('table').filter({ hasText: LABEL }).first()).toBeVisible({ timeout: 30_000 }).then(() => true, () => false);
      rec('qa: new version visible in the library', libOk);

      // 3. TECH_REVIEWER records REVIEWED (PG-DOC-REVIEW).
      page = await go('tech', browser, '/en/doc/review');
      await page.selectOption('select[name=doc]', docId);
      await page.selectOption('select[name=version]', versionId);
      await page.fill('input[name=comment]', 'SIMULATED-5C2 review comment');
      await page.locator('#f-review button[type=submit]').click();
      await expect(page.getByRole('status').filter({ hasText: /Review recorded|تم تسجيل المراجعة/ })).toBeVisible({ timeout: 30_000 });
      const rres = await api('tech', browser, 'GET', `/api/v1/wf5/versions/${versionId}/reviews`);
      const reviewed = (rres.body as { decision: string }[]).some((r) => r.decision === 'REVIEWED');
      rec('tech: REVIEWED recorded on the version', reviewed, { status: rres.status });

      // 4. SOP assignment (PG-DOC-TRAINING, QA_OFFICER in the UI). Pick documents where the fixture user is not yet assigned.
      const freeDocs: string[] = [];
      for (const d of docs.slice(0, 60)) {
        const s = await api('qa', browser, 'GET', `/api/v1/wf5/documents/${d.id}/sop`);
        const list = (s.body ?? []) as { user_id: string }[];
        if (s.status === 200 && !list.some((a) => a.user_id === SOP_FIXTURE_USER_ID)) freeDocs.push(d.id);
        if (freeDocs.length >= 2) break;
      }
      rec('two documents without this assignment exist', freeDocs.length >= 2, { found: freeDocs.length });
      const trainDoc = freeDocs[0] ?? '';
      page = await go('qa', browser, '/en/doc/training');
      await page.selectOption('select[name=doc]', trainDoc);
      await page.fill('input[name=user_id]', SOP_FIXTURE_USER_ID);
      await page.fill('input[name=due_at]', '2027-06-30T09:00');
      await page.fill('input[name=reason]', 'SIMULATED-5C2 SOP assignment test');
      await page.locator('#f-sop button[type=submit]').click();
      await expect(page.getByRole('status').filter({ hasText: /Assignment created|تم إسناد التكليف/ })).toBeVisible({ timeout: 30_000 });
      const sres = await api('qa', browser, 'GET', `/api/v1/wf5/documents/${trainDoc}/sop`);
      rec('qa: SOP assignment stored (UI)', (sres.body as { user_id: string }[]).some((a) => a.user_id === SOP_FIXTURE_USER_ID), { status: sres.status });
      // TRAINING_COORDINATOR: the database accepts the assignment; the UI screen is not offered (GAP-5C2-TRAINCO-DOCLIST).
      const tc = await api('trainco', browser, 'POST', `/api/v1/wf5/documents/${freeDocs[1] ?? ''}/sop`, {
        user_id: SOP_FIXTURE_USER_ID, due_at: '2027-06-30T09:00:00Z', reason: 'SIMULATED-5C2 coordinator API path',
      });
      rec('trainco: API accepts an SOP assignment (database role list)', tc.status === 201, { status: tc.status });

      // 5. Server refusals. A valid body is sent, so the refusal is the role check and not a validation error.
      const vBody = { version_label: 'SIM-5C2-REFUSED', storage_key: 'sim://5c2/refused', content_hash: CONTENT_HASH, reason: 'SIMULATED-5C2 refusal probe' };
      const rBody = { decision: 'REVIEWED', comment: 'SIMULATED-5C2 refusal probe' };
      const sBody = { user_id: SOP_FIXTURE_USER_ID, due_at: '2027-06-30T09:00:00Z', reason: 'SIMULATED-5C2 refusal probe' };
      const probes: { who: Persona; method: string; url: string; body: unknown; label: string }[] = [
        { who: 'tech', method: 'POST', url: `/api/v1/wf5/documents/${docId}/versions`, body: vBody, label: 'TECH_REVIEWER cannot create a version' },
        { who: 'auditor', method: 'POST', url: `/api/v1/wf5/documents/${docId}/versions`, body: vBody, label: 'AUDITOR cannot create a version' },
        { who: 'trainco', method: 'POST', url: `/api/v1/wf5/documents/${docId}/versions`, body: vBody, label: 'TRAINING_COORDINATOR cannot create a version' },
        { who: 'analyst', method: 'POST', url: `/api/v1/wf5/versions/${versionId}/reviews`, body: rBody, label: 'ANALYST cannot record a review' },
        { who: 'auditor', method: 'POST', url: `/api/v1/wf5/versions/${versionId}/reviews`, body: rBody, label: 'AUDITOR cannot record a review' },
        { who: 'tech', method: 'POST', url: `/api/v1/wf5/documents/${docId}/sop`, body: sBody, label: 'TECH_REVIEWER cannot assign an SOP' },
        { who: 'analyst', method: 'GET', url: '/api/v1/wf5/workflows', body: null, label: 'ANALYST cannot read workflow definitions' },
      ];
      for (const p of probes) {
        const r = await api(p.who, browser, p.method as 'GET' | 'POST', p.url, p.body ?? undefined);
        const code = (r.json as { error?: { code?: string } } | null)?.error?.code ?? null;
        rec(`refusal: ${p.label}`, r.status === 403, { status: r.status, code });
      }
      // The refused probes must not have created rows: the version list still has exactly one SIM-5C2-REFUSED or none.
      const after = await api('qa', browser, 'GET', `/api/v1/wf5/documents/${docId}/versions`);
      const refusedRows = (after.body as { version_label: string }[]).filter((v) => v.version_label === 'SIM-5C2-REFUSED').length;
      rec('refusal: no version row created by refused probes', refusedRows === 0, { refusedRows });

      // 6. PG-ADM-WORKFLOW (read only) for QA_OFFICER and AUDITOR; the ANALYST refusal is in the role matrix.
      for (const who of ['qa', 'auditor'] as Persona[]) {
        const wp = await go(who, browser, '/en/adm/workflow');
        const denied = /You do not have permission to view this page/.test(await wp.locator('body').innerText());
        rec(`${who}: PG-ADM-WORKFLOW readable`, !denied);
      }

      // 7. PG-NOTIF-INBOX: own items only. Mark one unread item as read for the first persona that has one.
      let marked = false;
      for (const who of ['analyst', 'tech', 'qa', 'trainco', 'auditor', 'admin'] as Persona[]) {
        const n = await api(who, browser, 'GET', '/api/v1/wf5/notifications?limit=200');
        const rows = (n.body ?? []) as { id: string; status: string; recipient_id: string }[];
        const recipients = new Set(rows.map((r) => r.recipient_id));
        rec(`${who}: inbox lists only own items`, recipients.size <= 1, { rows: rows.length, recipients: recipients.size });
        const unread = rows.find((r) => r.status === 'Unread');
        if (!marked && unread) {
          const ip = await go(who, browser, '/en/notif/inbox');
          await ip.locator('section button', { hasText: 'Mark as read' }).first().click();
          await expect(ip.getByRole('status').filter({ hasText: /marked as read/ })).toBeVisible({ timeout: 30_000 });
          const again = await api(who, browser, 'GET', '/api/v1/wf5/notifications?limit=200');
          const now = (again.body as { id: string; status: string }[]).find((r) => r.id === unread.id);
          rec(`${who}: an unread item is marked read by its owner`, now?.status === 'Read', { status: now?.status ?? null });
          marked = true;
        }
      }
      rec('an unread inbox item was available to mark as read', marked);
      const miss = await api('analyst', browser, 'POST', `/api/v1/wf5/notifications/${crypto.randomUUID()}/read`, {});
      rec('refusal: marking an unknown or foreign notification fails', miss.status === 404, { status: miss.status, code: (miss.json as { error?: { code?: string } } | null)?.error?.code ?? null });
    } finally {
      for (const s of open.values()) {
        restTotal += s.restHits.length;
        await s.ctx.close();
      }
      fs.mkdirSync(evidenceDir, { recursive: true });
      fs.writeFileSync(`${evidenceDir}/flow_5c2.json`, JSON.stringify({ tag: 'SIMULATED-5C2', label: LABEL, rest_requests: restTotal, relogins, steps, failures }, null, 1));
    }
    expect(failures, 'flow failures').toEqual([]);
    expect(restTotal, 'zero /rest/v1/ requests').toBe(0);
  });
});
