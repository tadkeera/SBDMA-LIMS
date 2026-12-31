import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { personaContext, type Persona } from '../oq/helpers';

// Station 3C-4 (M08 reagents, standards, lots, receipts, issue, expiry, SDS).
// 1) Read smoke: pages render, no direct /rest/v1/ calls from the browser, GET routes answer per role.
// 2) Write cycle tagged SIMULATED-3C4 (DEC-09): UI catalogue add -> receipt -> issue refused while quarantined ->
//    QA release -> issue OK -> over-balance issue refused (no negative stock) -> expired receipt refused.
//    Every created ID is recorded in the evidence file. Nothing is deleted.
const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w3-3c4');
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const TAG = 'SIMULATED-3C4';
const created: Record<string, unknown> = { tag: TAG, stamp };

const PAGES = ['reagent-cat', 'reagent-lots', 'std-cat', 'std-lots', 'stock', 'receipt', 'issue', 'expiry', 'sds'];
const READ_ROUTES = ['/api/v1/wf3/reagents', '/api/v1/wf3/reference-standards', '/api/v1/wf3/lots/reagent', '/api/v1/wf3/lots/standard', '/api/v1/wf3/inventory-ledger', '/api/v1/wf3/sds', '/api/v1/wf3/coa'];

function watchRest(page: Page) {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
}

test.describe.serial('3C-4 read smoke', () => {
  for (const who of ['inventory', 'qa', 'analyst'] as Persona[]) {
    test(`pages render for ${who} without browser REST calls`, async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, who);
      const hits = watchRest(page);
      for (const p of PAGES) {
        const res = await page.goto(`/en/res/${p}`, { waitUntil: 'networkidle' });
        expect(res?.status() ?? 0, p).toBeLessThan(500);
        await expect(page.locator('body'), p).not.toContainText('Application error');
      }
      expect(hits).toEqual([]);
      await ctx.close();
    });
    test(`GET routes answer for ${who}`, async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, who);
      const out: Record<string, number> = {};
      for (const r of READ_ROUTES) {
        const res = await page.request.get(r);
        out[r] = res.status();
        expect(res.status(), r).toBeLessThan(500);
      }
      created[`read_${who}`] = out;
      await ctx.close();
    });
  }
});

async function json(api: APIRequestContext, method: 'GET' | 'POST' | 'PATCH', url: string, data?: unknown) {
  const res = method === 'GET' ? await api.get(url) : await api.fetch(url, { method, data, headers: { 'content-type': 'application/json' } });
  const body = await res.json().catch(() => null);
  return { status: res.status(), body };
}

test('write cycle SIMULATED-3C4: receive -> refuse issue (quarantine) -> QA release -> issue -> refuse over-balance -> refuse expired', async ({ browser }) => {
  const inv = await personaContext(browser, 'inventory');
  const qa = await personaContext(browser, 'qa');
  const code = `${TAG}-R-${stamp}`;
  const lotNo = `${TAG}-L-${stamp}`;
  const expiresAt = new Date(Date.now() + 180 * 86_400_000).toISOString();

  // 1. UI write: add a catalogue reagent through the form.
  await inv.page.goto('/en/res/reagent-cat', { waitUntil: 'networkidle' });
  const addForm = inv.page.locator('form').filter({ has: inv.page.locator('input[name="code"]') });
  await expect(addForm).toHaveCount(1);
  await addForm.locator('input[name="code"]').fill(code);
  await addForm.locator('input[name="name"]').fill(`${TAG} reagent ${stamp}`);
  await addForm.locator('button[type="submit"]').click();
  await expect(addForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });

  const list = await json(inv.page.request, 'GET', '/api/v1/wf3/reagents');
  expect(list.status).toBe(200);
  const reagent = (list.body?.data as Array<{ id: string; code: string }>).find((x) => x.code === code);
  expect(reagent, 'catalogue row created').toBeTruthy();
  created.reagent_id = reagent!.id;
  created.reagent_code = code;

  // 2. Receipt -> new lot in Quarantine with IN movement.
  const rec = await json(inv.page.request, 'POST', '/api/v1/wf3/receipts', {
    kind: 'reagent', item_id: reagent!.id, lot_no: lotNo, expiry_at: expiresAt, quantity: 10, reason: `${TAG} receipt`,
  });
  expect(rec.status).toBe(201);
  const lotId = rec.body?.data?.lot_id as string;
  created.lot_id = lotId;
  created.lot_no = lotNo;
  created.receipt_balance = rec.body?.data?.balance;
  expect(lotId).toBeTruthy();

  // 3. Issue while Quarantine must be refused (LOT_NOT_ISSUABLE).
  const refuseQ = await json(inv.page.request, 'POST', `/api/v1/wf3/lots/reagent/${lotId}/movements`, { direction: 'OUT', quantity: 2, reason: `${TAG} issue while quarantined` });
  created.refused_quarantine = { status: refuseQ.status, code: refuseQ.body?.error?.code };
  expect(refuseQ.status).toBe(409);
  expect(refuseQ.body?.error?.code).toBe('LOT_NOT_ISSUABLE');

  // 4. QA releases the lot.
  const rel = await json(qa.page.request, 'POST', `/api/v1/wf3/lots/reagent/${lotId}/status`, { status: 'Released', reason: `${TAG} QA release` });
  created.qa_release_status = rel.status;
  expect(rel.status).toBe(200);

  // 5. Issue 3 from Released -> OK, balance 7.
  const issue = await json(inv.page.request, 'POST', `/api/v1/wf3/lots/reagent/${lotId}/movements`, { direction: 'OUT', quantity: 3, reason: `${TAG} issue to dept` });
  created.issue_3_status = issue.status;
  expect(issue.status).toBe(200);
  expect(issue.body?.data?.balance).toBe(7);

  // 6. Over-balance issue refused (no negative stock).
  const over = await json(inv.page.request, 'POST', `/api/v1/wf3/lots/reagent/${lotId}/movements`, { direction: 'OUT', quantity: 99, reason: `${TAG} over-balance` });
  created.refused_over_balance = { status: over.status, code: over.body?.error?.code };
  expect(over.status).toBe(409);
  expect(over.body?.error?.code).toBe('INSUFFICIENT_BALANCE');

  // 7. Expired receipt refused (no lot created).
  const past = await json(inv.page.request, 'POST', '/api/v1/wf3/receipts', {
    kind: 'reagent', item_id: reagent!.id, lot_no: `${TAG}-EXP-${stamp}`, expiry_at: '2020-01-01T00:00:00.000Z', quantity: 1, reason: `${TAG} expired attempt`,
  });
  created.refused_expired = { status: past.status, code: past.body?.error?.code };
  expect(past.status).toBeGreaterThanOrEqual(400);
  expect(past.status).toBeLessThan(500);

  // 8. Ledger shows the cycle (read-only check).
  const ledger = await json(inv.page.request, 'GET', '/api/v1/wf3/inventory-ledger');
  const mine = (ledger.body?.data as Array<{ lot_ref: string | null }> ?? []).filter((t) => (t.lot_ref ?? '').includes(lotNo));
  created.ledger_rows_for_lot = mine.length;

  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(path.join(evidenceDir, `write_cycle_${stamp}.json`), JSON.stringify(created, null, 2));
  await inv.ctx.close();
  await qa.ctx.close();
});
