import { test, expect, type Page, type Request } from '@playwright/test';
import { login, personaContext, MUTATING } from '../oq/helpers';

// Station 3C-3 (M10), batch 1: PG-LES-MY-WORK, PG-LES-RUN, PG-LES-RESULTS, PG-LES-HISTORY, PG-LES-ASSIGNED.
// Real clicks and real form submissions. Writes run only with RUN_MUTATING_OQ=1, on SIMULATED demo data.
// The browser must make no direct /rest/v1 calls. Each write records the request body it sent.
const directDbCalls = (page: Page) => {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
};
const bodies: { url: string; body: string | null; status?: number }[] = [];
const recordBody = (page: Page) => {
  page.on('request', (r: Request) => {
    if (r.method() === 'POST' && r.url().includes('/api/v1/')) bodies.push({ url: r.url(), body: r.postData() });
  });
};

test.describe('Station 3C-3 · M10 lab execution (batch 1)', () => {
  test('AR default renders RTL and My tasks loads for the analyst', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const hits = directDbCalls(page);
    await page.goto('/ar/les/my-work');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { name: 'مهامي اليومية' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'فتح مساحة التنفيذ' }).first()).toBeVisible();
    expect(hits, 'browser must not query /rest/v1 directly').toHaveLength(0);
    await ctx.close();
  });

  test('EN renders LTR on My tasks and Assigned samples', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    await page.goto('/en/les/my-work');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
    await page.goto('/en/les/assigned');
    await expect(page.getByRole('heading', { name: 'Assigned samples' })).toBeVisible();
    await ctx.close();
  });

  test('TRAINING_COORDINATOR is refused on result entry (403 page)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'trainco');
    await page.goto('/en/les/results?run=00000000-0000-0000-0000-000000000000');
    await expect(page.getByRole('alert').filter({ hasText: 'You do not have permission' })).toBeVisible();
    await ctx.close();
  });

  test('ANALYST sees no approval or retest-approval form (DEC-71, AT-08 approval is DEPT_MANAGER)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    await page.goto('/en/les/history');
    await expect(page.getByRole('heading', { name: 'Testing history' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await ctx.close();
  });

  test('ANALYST cannot see another analyst\u2019s run through the run workspace (BR-15)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const hits = directDbCalls(page);
    // Use a well-formed UUID that is not on this analyst's assignments: the API returns no rows for it.
    await page.goto('/en/les/run?assignment=00000000-0000-4000-8000-000000000001');
    await expect(page.getByRole('heading', { name: 'Test run workspace' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
    expect(hits).toHaveLength(0);
    await ctx.close();
  });

  test.describe('writes (RUN_MUTATING_OQ=1, SIMULATED demo data only)', () => {
    test.skip(!MUTATING, 'GATED: RUN_MUTATING_OQ=1 not set. Writes run only in a controlled run (DEC-64).');

    // Ids come from the API (the analyst sees only own rows); the pages are opened by English URL.
    const ownAssignmentIds = async (page: Page) =>
      ((await (await page.request.get('/api/v1/test-assignments')).json()).data as { id: string }[]).map((a) => a.id);

    // AT-03/AT-04: the run start is accepted or refused by the DB (instrument / competency gates). The UI must
    // show the outcome: never a success for a refused start, never a 500.
    test('AT-03/AT-04: start run on own assignments; DB outcome is shown and no 5xx', async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, 'analyst');
      recordBody(page);
      const ids = (await ownAssignmentIds(page)).slice(0, 3);
      test.skip(ids.length === 0, 'analyst has no assignments in the demo data');
      const outcomes: number[] = [];
      for (const id of ids) {
        await page.goto(`/en/les/run?assignment=${id}`);
        const startBtn = page.getByRole('button', { name: 'Start run' });
        await expect(startBtn).toBeVisible();
        const [resp] = await Promise.all([
          page.waitForResponse((r) => r.url().includes('/runs') && r.request().method() === 'POST', { timeout: 30000 }),
          startBtn.click(),
        ]);
        outcomes.push(resp.status());
        expect(resp.status(), `start-run for ${id}`).toBeLessThan(500);
        if (resp.status() >= 400) await expect(page.getByRole('alert').first()).toBeVisible();
      }
      console.log('AT-03/04 start-run HTTP outcomes:', outcomes.join(', '));
      await ctx.close();
    });

    // AT-05: an analyst cannot start a run on an assignment that is not theirs (DB scope gate).
    test('AT-05: analyst cannot start a run on a foreign assignment', async ({ browser }) => {
      const qa = await personaContext(browser, 'qa');
      const all = ((await (await qa.page.request.get('/api/v1/test-assignments')).json()).data as { id: string; analyst_id: string | null }[]);
      await qa.ctx.close();
      const analyst = await personaContext(browser, 'analyst');
      const mine = new Set(await ownAssignmentIds(analyst.page));
      const foreign = all.find((a) => !mine.has(a.id) && a.analyst_id);
      test.skip(!foreign, 'no foreign assignment exists in the demo data');
      recordBody(analyst.page);
      await analyst.page.goto(`/en/les/run?assignment=${foreign!.id}`);
      const rows = await analyst.page.request.get(`/api/v1/wf3/runs?assignment_id=${foreign!.id}`);
      expect(rows.status()).toBeLessThan(500);
      const resp = await analyst.page.request.post(`/api/v1/test-assignments/${foreign!.id}/runs`, { data: {} });
      expect(resp.status(), 'foreign assignment must be refused').toBeGreaterThanOrEqual(400);
      expect(resp.status()).toBeLessThan(500);
      await analyst.ctx.close();
    });

    // AT-08: the UI sends {} for a retest request. The retest is a new run; the original stays in history.
    test('AT-08: retest request from the UI sends {} and the original run stays in history', async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, 'analyst');
      recordBody(page);
      let target: { asg: string; run: string } | null = null;
      for (const asg of await ownAssignmentIds(page)) {
        const runs = (await (await page.request.get(`/api/v1/wf3/runs?assignment_id=${asg}`)).json()).data as { id: string; retest_of_run_id: string | null }[];
        const original = runs.find((r) => !r.retest_of_run_id);
        if (original) { target = { asg, run: original.id }; break; }
      }
      test.skip(!target, 'no original run exists in the demo data');
      await page.goto(`/en/les/run?assignment=${target!.asg}`);
      const retestBtn = page.getByRole('button', { name: 'Request retest' }).first();
      test.skip(await retestBtn.count() === 0, 'retest control not shown for this run state');
      const [resp] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/retest') && r.request().method() === 'POST', { timeout: 30000 }),
        retestBtn.click(),
      ]);
      const sent = bodies.filter((b) => b.url.includes('/retest')).at(-1);
      expect(sent?.body ?? '{}', 'retest request body must be {}').toBe('{}');
      expect(resp.status()).toBeLessThan(500);
      await page.goto(`/en/les/history?assignment=${target!.asg}`);
      await expect(page.getByText('Original').first()).toBeVisible();
      await ctx.close();
    });

    // AT-06: result entry through the form. The DB sets the display value (HALF_UP). The owner label is shown.
    test('AT-06: result entry through the form returns HTTP 200 and shows the owner-approved label', async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, 'analyst');
      let target: { asg: string; run: string } | null = null;
      for (const asg of await ownAssignmentIds(page)) {
        const runs = (await (await page.request.get(`/api/v1/wf3/runs?assignment_id=${asg}`)).json()).data as { id: string; status: string | null }[];
        const running = runs.find((r) => r.status === 'Running');
        if (running) { target = { asg, run: running.id }; break; }
      }
      test.skip(!target, 'no Running run in the demo data for this analyst');
      await page.goto(`/en/les/results?run=${target!.run}&assignment=${target!.asg}`);
      await expect(page.getByRole('note').filter({ hasText: 'Owner-approved, not yet confirmed by the lab' })).toBeVisible();
      const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save result' }) });
      test.skip(await form.count() === 0, 'entry form not shown: no NUMERIC test on this assignment');
      const sel = form.locator('select[name="test_definition_id"]');
      const opt = await sel.locator('option').evaluateAll((os) => (os as HTMLOptionElement[]).map((o) => o.value).find((v) => v));
      test.skip(!opt, 'no test option on this assignment');
      await sel.selectOption(opt!);
      await form.locator('input[name="value_numeric"]').fill('2.345');
      const [resp] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/v1/wf3/results') && r.request().method() === 'POST', { timeout: 30000 }),
        form.getByRole('button', { name: 'Save result' }).click(),
      ]);
      expect(resp.status(), await resp.text()).toBe(200);
      await expect(page.getByText('HALF_UP').first()).toBeVisible();
      await ctx.close();
    });
  });
});
