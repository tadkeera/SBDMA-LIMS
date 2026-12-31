import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { personaContext, type Persona } from '../oq/helpers';

// Station 3C-5 (M09 stability). 1) Read smoke: pages render per role, no direct /rest/v1/ calls, blocked states, ar/RTL.
// 2) Write cycle tagged SIMULATED-3C5 (DEC-09): chamber -> condition -> protocol -> approve -> study -> activate with {} ->
//    timepoint -> pull (reception), then negative refusals. Every created ID is recorded. Nothing is deleted.
const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w3-3c5');
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const TAG = 'SIMULATED-3C5';
const DEMO_BATCH = 'DEMO-B-001';
const created: Record<string, unknown> = { tag: TAG, stamp, refusals: {} };

const PAGES = ['protocols', 'studies', 'batches', 'chambers', 'timepoints', 'schedule', 'results', 'trends', 'reports'];
const PERSONAS: Persona[] = ['qa', 'dept', 'instoff', 'reception', 'analyst', 'inventory'];
const READ_ROUTES = [
  '/api/v1/wf3/stability/protocols', '/api/v1/wf3/stability/studies', '/api/v1/wf3/stability/batches',
  '/api/v1/wf3/stability/chambers', '/api/v1/wf3/stability/conditions', '/api/v1/wf3/stability/schedule', '/api/v1/wf3/stability/sites',
];
// Blocked for ANALYST per the 0038 role lists (GAP-3C5-STAB-ANALYST-SCOPE).
const ANALYST_BLOCKED = ['protocols', 'studies', 'timepoints', 'schedule', 'trends', 'reports'];
const FORBIDDEN_EN = 'You do not have permission to view this page.';

function watchRest(page: Page) {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
}

test.describe.serial('3C-5 read smoke', () => {
  for (const who of PERSONAS) {
    test(`pages render for ${who} without browser REST calls`, async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, who);
      const hits = watchRest(page);
      const statuses: Record<string, number> = {};
      for (const p of PAGES) {
        const res = await page.goto(`/en/stb/${p}`, { waitUntil: 'networkidle' });
        statuses[p] = res?.status() ?? 0;
        expect(statuses[p], p).toBeLessThan(500);
        await expect(page.locator('body'), p).not.toContainText('Application error');
      }
      expect(hits).toEqual([]);
      created[`pages_${who}`] = statuses;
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
      created[`routes_${who}`] = out;
      await ctx.close();
    });
  }

  test('ANALYST is blocked from the fail-closed pages and sees the permission message', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    for (const p of ANALYST_BLOCKED) {
      await page.goto(`/en/stb/${p}`, { waitUntil: 'networkidle' });
      await expect(page.locator('body'), p).toContainText(FORBIDDEN_EN);
    }
    created.analyst_blocked = ANALYST_BLOCKED;
    await ctx.close();
  });

  test('ar/RTL and en/LTR render on the same page', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'qa');
    await page.goto('/ar/stb/protocols', { waitUntil: 'networkidle' });
    const ar = await page.evaluate(() => document.documentElement.getAttribute('dir') ?? document.documentElement.lang);
    await page.goto('/en/stb/protocols', { waitUntil: 'networkidle' });
    const en = await page.evaluate(() => document.documentElement.getAttribute('dir') ?? document.documentElement.lang);
    created.direction = { ar, en };
    expect(ar).toBe('rtl');
    expect(en).toBe('ltr');
    await ctx.close();
  });
});

async function json(api: APIRequestContext, method: 'GET' | 'POST', url: string, data?: unknown) {
  const res = method === 'GET' ? await api.get(url) : await api.fetch(url, { method, data, headers: { 'content-type': 'application/json' } });
  const body = await res.json().catch(() => null);
  return { status: res.status(), body };
}

test('write cycle SIMULATED-3C5 through the UI, with negative refusals', async ({ browser }) => {
  const instoff = await personaContext(browser, 'instoff');
  const qa = await personaContext(browser, 'qa');
  const reception = await personaContext(browser, 'reception');
  const dept = await personaContext(browser, 'dept');
  const analyst = await personaContext(browser, 'analyst');
  const code = `${TAG}-CH-${stamp}`;
  const protoCode = `${TAG}-P-${stamp}`;
  const condCode = `${TAG}-K-${stamp}`;

  // 1. INSTRUMENT_OFFICER: chamber through the form (site from the site list).
  const sites = await json(instoff.page.request, 'GET', '/api/v1/wf3/stability/sites');
  const siteId = (sites.body?.data as Array<{ id: string }>)[0].id;
  await instoff.page.goto('/en/stb/chambers', { waitUntil: 'networkidle' });
  const chForm = instoff.page.locator('form').filter({ has: instoff.page.locator('input[name="chamber_code"]') });
  await expect(chForm).toHaveCount(1);
  await chForm.locator('select[name="site_id"]').selectOption(siteId);
  await chForm.locator('input[name="chamber_code"]').fill(code);
  await chForm.locator('input[name="temp_target_c"]').fill('25');
  await chForm.locator('input[name="temp_tolerance_c"]').fill('2');
  await chForm.locator('input[name="rh_target_pct"]').fill('60');
  await chForm.locator('input[name="rh_tolerance_pct"]').fill('5');
  await chForm.locator('button[type="submit"]').click();
  await expect(chForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });
  const chList = await json(instoff.page.request, 'GET', '/api/v1/wf3/stability/chambers');
  const chamber = (chList.body?.data as Array<{ id: string; chamber_code: string }>).find((c) => c.chamber_code === code);
  expect(chamber, 'chamber created').toBeTruthy();
  created.chamber_id = chamber!.id;
  created.chamber_code = code;

  // 2. QA_OFFICER: condition linked to the chamber (UI).
  await qa.page.goto('/en/stb/chambers', { waitUntil: 'networkidle' });
  const kForm = qa.page.locator('form').filter({ has: qa.page.locator('input[name="code"]') }).filter({ has: qa.page.locator('input[name="label_en"]') });
  await expect(kForm).toHaveCount(1);
  await kForm.locator('input[name="code"]').fill(condCode);
  await kForm.locator('input[name="label_en"]').fill(`${TAG} condition ${stamp}`);
  await kForm.locator('input[name="ich_zone"]').fill('IVa');
  await kForm.locator('input[name="temp_c"]').fill('25');
  await kForm.locator('input[name="rh_pct"]').fill('60');
  await kForm.locator('select[name="chamber_id"]').selectOption(chamber!.id);
  await kForm.locator('button[type="submit"]').click();
  await expect(kForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });
  const kList = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/conditions');
  const condition = (kList.body?.data as Array<{ id: string; code: string }>).find((k) => k.code === condCode);
  expect(condition, 'condition created').toBeTruthy();
  created.condition_id = condition!.id;
  created.condition_code = condCode;

  // 3. QA_OFFICER: protocol (UI), then approval from the row (UI).
  await qa.page.goto('/en/stb/protocols', { waitUntil: 'networkidle' });
  const pForm = qa.page.locator('form').filter({ has: qa.page.locator('input[name="code"]') }).filter({ has: qa.page.locator('select[name="study_type"]') });
  await expect(pForm).toHaveCount(1);
  await pForm.locator('input[name="code"]').fill(protoCode);
  await pForm.locator('input[name="title"]').fill(`${TAG} protocol ${stamp}`);
  await pForm.locator('select[name="study_type"]').selectOption('LONG_TERM');
  await pForm.locator('input[name="version_label"]').fill('v1');
  await pForm.locator('button[type="submit"]').click();
  await expect(pForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });
  const pList = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/protocols');
  const protocol = (pList.body?.data as Array<{ id: string; protocol_code: string; status: string }>).find((p) => p.protocol_code === protoCode);
  expect(protocol, 'protocol created').toBeTruthy();
  created.protocol_id = protocol!.id;
  created.protocol_code = protoCode;
  created.protocol_status_before_approval = protocol!.status;

  await qa.page.reload({ waitUntil: 'networkidle' });
  const pRow = qa.page.locator('tr', { hasText: protoCode });
  await pRow.locator('input[name="reason"]').fill(`${TAG} approval`);
  await pRow.locator('button[type="submit"]').click();
  await expect(qa.page.locator('tr', { hasText: protoCode }).getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 }).catch(() => undefined);
  await qa.page.reload({ waitUntil: 'networkidle' });
  const pList2 = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/protocols');
  const approved = (pList2.body?.data as Array<{ protocol_code: string; status: string }>).find((p) => p.protocol_code === protoCode);
  created.protocol_status_after_approval = approved?.status;
  expect(approved?.status).toBe('Approved');

  // 4. QA_OFFICER: study on the demo batch (UI).
  const bList = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/batches');
  const batch = (bList.body?.data as Array<{ id: string; batch_no: string }>).find((b) => b.batch_no === DEMO_BATCH);
  const prodList = await json(qa.page.request, 'GET', '/api/v1/products');
  const product = (prodList.body?.data as Array<{ id: string }>)[0];
  expect(batch && product).toBeTruthy();
  await qa.page.goto('/en/stb/studies', { waitUntil: 'networkidle' });
  const sForm = qa.page.locator('form').filter({ has: qa.page.locator('select[name="protocol_id"]') });
  await expect(sForm).toHaveCount(1);
  await sForm.locator('select[name="protocol_id"]').selectOption(protocol!.id);
  await sForm.locator('select[name="product_id"]').selectOption(product.id);
  await sForm.locator('select[name="batch_id"]').selectOption(batch!.id);
  await sForm.locator('button[type="submit"]').click();
  await expect(sForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });
  const sList = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/studies');
  const study = (sList.body?.data as Array<{ id: string; protocol_code: string; status: string }>).find((s) => s.protocol_code === protoCode);
  expect(study, 'study created').toBeTruthy();
  created.study_id = study!.id;
  created.study_status_before_activation = study!.status;

  // 5a. Negative refusal first: activation with no timepoints is refused (NO_TIMEPOINTS, DB rule). Study stays Planned.
  const noTp = await json(qa.page.request, 'POST', `/api/v1/wf3/stability/studies/${study!.id}/activate`, {});
  created.refusals = { ...(created.refusals as object), activate_without_timepoint: { status: noTp.status, code: noTp.body?.error?.code } };
  expect(noTp.status).toBe(409);
  expect(noTp.body?.error?.code).toBe('NO_TIMEPOINTS');

  // 6. QA_OFFICER: timepoint on the study (UI).
  await qa.page.goto(`/en/stb/timepoints?study=${study!.id}`, { waitUntil: 'networkidle' });
  const tForm = qa.page.locator('form').filter({ has: qa.page.locator('select[name="condition_id"]') });
  await expect(tForm).toHaveCount(1);
  await tForm.locator('input[name="target"]').fill('3M');
  await tForm.locator('select[name="condition_id"]').selectOption(condition!.id);
  await tForm.locator('select[name="chamber_id"]').selectOption(chamber!.id);
  await tForm.locator('button[type="submit"]').click();
  await expect(tForm.getByText(/Saved\.|تم الحفظ بنجاح\./)).toBeVisible({ timeout: 20000 });
  const tList = await json(qa.page.request, 'GET', `/api/v1/wf3/stability/studies/${study!.id}/timepoints`);
  const tp = (tList.body?.data as Array<{ id: string; target: string; status: string }>).find((t) => t.target === '3M');
  expect(tp, 'timepoint created').toBeTruthy();
  created.timepoint_id = tp!.id;
  created.timepoint_status_before_pull = tp!.status;

  // 6b. QA_OFFICER: activate from the row once a timepoint exists. The form sends {} (DEC-74 note).
  await qa.page.goto('/en/stb/studies', { waitUntil: 'networkidle' });
  const actRow = qa.page.locator('tr', { hasText: protoCode });
  const [actResp] = await Promise.all([
    qa.page.waitForResponse((r) => r.url().includes(`/studies/${study!.id}/activate`) && r.request().method() === 'POST'),
    actRow.locator('button[type="submit"]').click(),
  ]);
  created.activate_ui_status = actResp.status();
  expect(actResp.status()).toBe(200);
  const sList2 = await json(qa.page.request, 'GET', '/api/v1/wf3/stability/studies');
  const active = (sList2.body?.data as Array<{ id: string; status: string }>).find((s) => s.id === study!.id);
  created.study_status_after_activation = active?.status;
  expect(active?.status).toBe('Active');


  // 7. RECEPTION_OFFICER: pull with a sample from the study batch (UI).
  const cands = await json(reception.page.request, 'GET', `/api/v1/wf3/stability/studies/${study!.id}/pull-candidates`);
  const sample = (cands.body?.data as Array<{ id: string; sample_no: string }>)[0];
  expect(sample, 'pull candidate present').toBeTruthy();
  await reception.page.goto(`/en/stb/timepoints?study=${study!.id}`, { waitUntil: 'networkidle' });
  const pullRow = reception.page.locator('tr', { hasText: '3M' });
  await pullRow.locator('select[name="sample_id"]').selectOption(sample.id);
  const [pullResp] = await Promise.all([
    reception.page.waitForResponse((r) => r.url().includes('/timepoints/') && r.url().endsWith('/pull') && r.request().method() === 'POST'),
    pullRow.locator('button[type="submit"]').click(),
  ]);
  created.pull_ui_status = pullResp.status();
  expect(pullResp.status()).toBe(200);
  const tList2 = await json(reception.page.request, 'GET', `/api/v1/wf3/stability/studies/${study!.id}/timepoints`);
  const tp2 = (tList2.body?.data as Array<{ id: string; status: string }>).find((t) => t.id === tp!.id);
  created.sample_id = sample.id;
  created.sample_no = sample.sample_no;
  created.timepoint_status_after_pull = tp2?.status;
  expect(tp2?.status).toBe('Pulled');

  // 8. Negative refusals (each must be refused, never 200 or 500).
  const refAnalyst = await json(analyst.page.request, 'POST', `/api/v1/wf3/stability/studies/${study!.id}/activate`, {});
  created.refusals = { ...(created.refusals as object), analyst_activate: { status: refAnalyst.status, code: refAnalyst.body?.error?.code } };
  expect(refAnalyst.status).toBe(403);

  const refDept = await json(dept.page.request, 'POST', `/api/v1/wf3/stability/protocols/${protocol!.id}/approve`, { reason: `${TAG} dept approval` });
  created.refusals = { ...(created.refusals as object), dept_approve_protocol: { status: refDept.status, code: refDept.body?.error?.code } };
  expect(refDept.status).toBe(403);

  const refRepull = await json(reception.page.request, 'POST', `/api/v1/wf3/stability/timepoints/${tp!.id}/pull`, { sample_id: sample.id });
  created.refusals = { ...(created.refusals as object), repull_timepoint: { status: refRepull.status, code: refRepull.body?.error?.code } };
  expect(refRepull.status).toBeGreaterThanOrEqual(400);
  expect(refRepull.status).toBeLessThan(500);

  const refBadStudy = await json(qa.page.request, 'GET', `/api/v1/wf3/stability/studies/${study!.id}/report`);
  created.report = refBadStudy.body?.data ?? refBadStudy.body;
  created.report_status = refBadStudy.status;

  // Trends (read only, PROVISIONAL).
  const trends = await json(qa.page.request, 'GET', `/api/v1/wf3/stability/studies/${study!.id}/trends`);
  created.trends_status = trends.status;

  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(path.join(evidenceDir, `write_cycle_${stamp}.json`), JSON.stringify(created, null, 2));
  await Promise.all([instoff.ctx.close(), qa.ctx.close(), reception.ctx.close(), dept.ctx.close(), analyst.ctx.close()]);
});
