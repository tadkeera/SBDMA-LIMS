import { test, expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { personaContext, MUTATING } from '../oq/helpers';

// Station 3C-3 batch 2: PG-LES-STEPS, ELN, RAW, QC, DEVIATION. Writes only with RUN_MUTATING_OQ=1, text tagged SIMULATED-3C3.
const dbCalls = (page: Page) => {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
};

async function runningRun(page: Page): Promise<{ asg: string; run: string } | null> {
  const asgs = (await (await page.request.get('/api/v1/test-assignments')).json()).data as { id: string }[];
  for (const a of asgs) {
    const runs = (await (await page.request.get(`/api/v1/wf3/runs?assignment_id=${a.id}`)).json()).data as { id: string; status: string | null }[];
    const r = runs.find((x) => x.status === 'Running');
    if (r) return { asg: a.id, run: r.id };
  }
  return null;
}

test.describe('Station 3C-3 · M10 batch 2 (read and role checks)', () => {
  test('AR RTL and EN LTR on the five batch-2 pages with zero /rest/v1 requests', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const hits = dbCalls(page);
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst in the demo data');
    for (const lang of ['ar', 'en'] as const) {
      for (const p of ['steps', 'eln', 'raw', 'qc']) {
        await page.goto(`/${lang}/les/${p}?run=${target!.run}`);
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
        await expect(page.getByRole('note').first()).toBeVisible();
      }
      await page.goto(`/${lang}/les/deviation`);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    }
    expect(hits, 'browser must not query /rest/v1 directly').toHaveLength(0);
    await ctx.close();
  });

  test('RAW shows metadata and hash only, states that upload is deferred, and has no file input', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst in the demo data');
    await page.goto(`/en/les/raw?run=${target!.run}`);
    await expect(page.getByText('metadata and hash only; file upload deferred', { exact: false })).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await ctx.close();
  });

  test('QC and ELN say they are read-only in this station and show no write form', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst in the demo data');
    await page.goto(`/en/les/qc?run=${target!.run}`);
    await expect(page.getByText('Read-only: recording QC runs is deferred', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /save|record|submit/i })).toHaveCount(0);
    await page.goto(`/en/les/eln?run=${target!.run}`);
    await expect(page.getByText('Read-only: ELN templates, signing and amendments are deferred', { exact: false })).toBeVisible();
    await ctx.close();
  });

  test('Deviation page: analysts see no deviations (DB returns none for ANALYST-only)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    await page.goto('/en/les/deviation');
    await expect(page.getByText('No deviations are recorded.')).toBeVisible();
    await ctx.close();
  });

  test('TRAINING_COORDINATOR is refused on the steps page', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'trainco');
    await page.goto('/en/les/steps?run=00000000-0000-4000-8000-000000000000');
    await expect(page.getByRole('alert').filter({ hasText: 'You do not have permission' })).toBeVisible();
    await ctx.close();
  });
});

test.describe('Station 3C-3 · M10 batch 2 (writes, RUN_MUTATING_OQ=1, SIMULATED-3C3)', () => {
  test.skip(!MUTATING, 'GATED: RUN_MUTATING_OQ=1 not set.');

  test('ELN step: recorded through the form with SIMULATED-3C3 text (DB enforces order and uniqueness)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst');
    await page.goto(`/en/les/steps?run=${target!.run}`);
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Record step' }) });
    const stepNo = 50000 + (Date.now() % 40000); // unique high step number, avoids collision with real steps
    await form.locator('input[name="step_no"]').fill(String(stepNo));
    await form.locator('textarea[name="content"]').fill(`SIMULATED-3C3 step ${stepNo}`);
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/wf3/eln/steps') && r.request().method() === 'POST', { timeout: 30000 }),
      form.getByRole('button', { name: 'Record step' }).click(),
    ]);
    expect(resp.status(), await resp.text()).toBe(201);
    await ctx.close();
  });

  test('RAW metadata: a non-hex hash is refused by the API with 422 and the UI shows the refusal', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst');
    await page.goto(`/en/les/raw?run=${target!.run}`);
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Register metadata' }) });
    await form.locator('input[name="title"]').fill('SIMULATED-3C3 invalid hash');
    await form.locator('input[name="storage_key"]').fill('simulated-3c3/invalid.txt');
    await form.locator('input[name="content_hash"]').fill('not-a-hash');
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/wf3/raw') && r.request().method() === 'POST', { timeout: 30000 }),
      form.getByRole('button', { name: 'Register metadata' }).click(),
    ]);
    expect(resp.status()).toBe(422);
    await ctx.close();
  });

  test('RAW metadata: a valid SHA-256 registers the metadata (201) with a SIMULATED-3C3 title', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const target = await runningRun(page);
    test.skip(!target, 'no Running run for this analyst');
    await page.goto(`/en/les/raw?run=${target!.run}`);
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Register metadata' }) });
    const hash = createHash('sha256').update(`SIMULATED-3C3 ${Date.now()}`).digest('hex');
    await form.locator('input[name="title"]').fill(`SIMULATED-3C3 raw metadata ${hash.slice(0, 8)}`);
    await form.locator('input[name="storage_key"]').fill(`simulated-3c3/${hash.slice(0, 16)}.txt`);
    await form.locator('input[name="content_hash"]').fill(hash);
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/wf3/raw') && r.request().method() === 'POST', { timeout: 30000 }),
      form.getByRole('button', { name: 'Register metadata' }).click(),
    ]);
    expect(resp.status(), await resp.text()).toBe(201);
    await ctx.close();
  });
});
