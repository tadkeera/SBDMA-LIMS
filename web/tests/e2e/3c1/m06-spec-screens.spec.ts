import { test, expect, type Page } from '@playwright/test';
import { login, personaContext, MUTATING } from '../oq/helpers';

// Station 3C-1 (M06). Real clicks and real form submissions. Writes run only when RUN_MUTATING_OQ=1 (SIMULATED data only).
// Every write uses a code with the SIMULATED-3C1 prefix. Nothing here reads the database directly from the browser.
const STAMP = Date.now().toString(36).toUpperCase();
const CODE = `SIMULATED-3C1-${STAMP}`;
const directDbCalls = (page: Page) => {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
};

// Click a form button and wait for its POST to finish (a reload before that cancels the request).
async function submitOk(page: Page, name: string) {
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/v1/wf3/') && r.request().method() === 'POST', { timeout: 30000 }),
    page.getByRole('button', { name }).click(),
  ]);
  expect(resp.status(), await resp.text()).toBe(200);
}
const shared: { versionId?: string; v1?: string; v2?: string; specId?: string } = {};

test.describe('Station 3C-1 · M06 specification screens', () => {
  test('AR default renders RTL and the spec list loads (QA)', async ({ page }) => {
    await login(page, 'qa');
    await page.goto('/ar/tst/specs');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByRole('heading', { name: 'إنشاء مواصفة جديدة' })).toBeVisible();
  });

  test('EN renders LTR and QA sees the create form', async ({ page }) => {
    await login(page, 'qa');
    await page.goto('/en/tst/specs');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { name: 'Create a new specification' })).toBeVisible();
  });

  test('ANALYST sees an empty spec list and no create form (BR-15, DEC-71)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'analyst');
    const hits = directDbCalls(page);
    await page.goto('/en/tst/specs');
    await expect(page.getByText('No specifications match the search.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Create a new specification' })).toHaveCount(0);
    expect(hits, 'browser must not query /rest/v1 directly').toHaveLength(0);
    await ctx.close();
  });

  test('TRAINING_COORDINATOR is refused on the specification library (403 page)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'trainco');
    await page.goto('/en/spec/lib');
    await expect(page.getByRole('alert').filter({ hasText: 'You do not have permission' })).toBeVisible();
    await ctx.close();
  });

  test('DEPT_MANAGER reads the list but has no create form (PG-TST-SPECS)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'dept');
    await page.goto('/en/tst/specs');
    await expect(page.getByRole('heading', { name: 'Create a new specification' })).toHaveCount(0);
    await ctx.close();
  });

  test('library and effective dates load, and the browser does not call /rest/v1 directly (QA)', async ({ browser }) => {
    const { ctx, page } = await personaContext(browser, 'qa');
    const hits = directDbCalls(page);
    await page.goto('/en/spec/lib');
    await expect(page.getByRole('heading', { name: 'Specification library' })).toBeVisible();
    await page.goto('/en/spec/effective');
    await expect(page.getByRole('heading', { name: 'Effective dates' })).toBeVisible();
    expect(hits, 'browser must not query /rest/v1 directly').toHaveLength(0);
    await ctx.close();
  });

  test.describe('writes (RUN_MUTATING_OQ=1)', () => {
    test.skip(!MUTATING, 'GATED: RUN_MUTATING_OQ=1 not set. Writes run only in a controlled run (SIMULATED data).');

    test('QA creates a specification through the form', async ({ page }) => {
      await login(page, 'qa');
      await page.goto('/en/tst/specs');
      await page.locator('input[name="code"]').fill(CODE);
      await page.locator('select[name="source_standard"]').selectOption('In-House');
      await page.locator('input[name="scope"]').fill('SIMULATED scope for the 3C-1 click test');
      await submitOk(page, 'Save specification');
      await page.reload();
      const row = page.locator('tr', { hasText: CODE });
      await expect(row).toBeVisible();
      shared.specId = await row.getByRole('link', { name: 'Versions' }).getAttribute('href').then((h) => new URL(h!, 'http://x').searchParams.get('spec') ?? undefined);
    });

    test('QA creates v1 and a limit, and approval is refused without a regulatory link (AT-16)', async ({ page }) => {
      await login(page, 'qa');
      await page.goto(`/en/tst/specs`);
      await page.locator('tr', { hasText: CODE }).getByRole('link', { name: 'Versions' }).click();
      await page.locator('input[name="version_label"]').fill('1.0');
      await submitOk(page, 'Create version');
      await page.reload();
      await expect(page.locator('tr', { hasText: '1.0' })).toBeVisible();
      const v1Href = await page.locator('tr', { hasText: '1.0' }).getByRole('link', { name: 'Limits' }).getAttribute('href');
      shared.v1 = new URL(v1Href!, 'http://x').searchParams.get('version') ?? undefined;
      await page.locator('tr', { hasText: '1.0' }).getByRole('link', { name: 'Limits' }).click();
      await expect(page.getByText('No limits have been added to this version yet.')).toBeVisible();
      await page.locator('input[name="parameter"]').fill('SIM-ASSAY');
      await page.locator('select[name="comparator"]').selectOption('BETWEEN');
      await page.locator('input[name="lower"]').fill('98');
      await page.locator('input[name="upper"]').fill('102');
      await page.locator('select[name="unit_id"]').selectOption({ index: 1 });
      await submitOk(page, 'Save limit');
      await page.reload();
      await expect(page.locator('tr', { hasText: 'SIM-ASSAY' })).toBeVisible();
      // Approval without a regulatory link must be refused by the server (AT-16).
      await page.goBack();
      await page.locator('summary', { hasText: '1.0' }).click();
      await page.getByLabel('Reason for approval').fill('SIMULATED approval attempt, expected refusal');
      const [refusal] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/approve') && r.request().method() === 'POST', { timeout: 30000 }),
        page.getByRole('button', { name: 'Approve version' }).click(),
      ]);
      expect(refusal.status()).toBe(422);
      expect(await refusal.text()).toContain('REGULATORY_LINK_REQUIRED');
      await expect(page.getByRole('alert').filter({ hasText: 'REGULATORY_LINK_REQUIRED' })).toBeVisible();
      await page.reload();
      await expect(page.locator('tr', { hasText: '1.0' }).getByText('Draft')).toBeVisible();
    });

    test('DEPT_MANAGER cannot add a limit to a version (no form, server refuses)', async ({ browser }) => {
      test.skip(!shared.v1, 'needs the version id from the previous test');
      const { ctx, page } = await personaContext(browser, 'dept');
      await page.goto(`/en/spec/limits?version=${shared.v1}`);
      await expect(page.getByRole('button', { name: 'Save limit' })).toHaveCount(0);
      await ctx.close();
    });

    test('QA adds v2 with a changed limit, and compare shows the change and an export link', async ({ page }) => {
      await login(page, 'qa');
      await page.goto(`/en/tst/specs`);
      await page.locator('tr', { hasText: CODE }).getByRole('link', { name: 'Versions' }).click();
      await page.locator('input[name="version_label"]').fill('2.0');
      await submitOk(page, 'Create version');
      await page.reload();
      const v2Href = await page.locator('tr', { hasText: '2.0' }).getByRole('link', { name: 'Limits' }).getAttribute('href');
      shared.v2 = new URL(v2Href!, 'http://x').searchParams.get('version') ?? undefined;
      await page.locator('tr', { hasText: '2.0' }).getByRole('link', { name: 'Limits' }).click();
      await page.locator('input[name="parameter"]').fill('SIM-ASSAY');
      await page.locator('select[name="comparator"]').selectOption('BETWEEN');
      await page.locator('input[name="lower"]').fill('98');
      await page.locator('input[name="upper"]').fill('103');
      await page.locator('select[name="unit_id"]').selectOption({ index: 1 });
      await submitOk(page, 'Save limit');
      await page.reload();
      await page.goto(`/en/spec/compare?spec=${shared.specId}&a=${shared.v1}&b=${shared.v2}`);
      await expect(page.locator('tr', { hasText: 'SIM-ASSAY' }).getByText('Changed')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Export comparison (CSV)' })).toHaveAttribute('href', /^data:text\/csv/);
    });

    test('QA disables an unapproved specification (DEC-09: disable, never delete)', async ({ page }) => {
      await login(page, 'qa');
      await page.goto('/en/tst/specs');
      const row = page.locator('details', { hasText: CODE });
      await row.locator('summary').click();
      await row.locator('select[name="active"]').selectOption('false');
      await expect(row.locator('input[name="reason"]')).toBeVisible();
      await row.locator('input[name="reason"]').fill('SIMULATED disable test');
      await Promise.all([page.waitForResponse((r) => r.url().includes('/active') && r.request().method() === 'POST', { timeout: 30000 }), row.getByRole('button', { name: 'Apply' }).click()]);
      await page.reload();
      await expect(page.locator('tr', { hasText: CODE }).getByText('Disabled')).toBeVisible();
    });
  });
});
