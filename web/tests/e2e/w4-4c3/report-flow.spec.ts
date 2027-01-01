// Station 4C-3 (DEC-89): open the ten M14 report screens as LAB_DIRECTOR (allowed on all ten), in ar and en.
// Each screen: title, PROVISIONAL tag, STD-21 block, table or empty state, CSV download with the STD-21 header and the
// PROVISIONAL tag, zero /rest/v1/ requests. Evidence: tests/evidence/w4-4c3/report_flow_4c3.json (no credentials).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, evidenceDir, REPORT_PAGES, MODULE_ERROR } from './helpers';

test('report flow: ten M14 screens, PROVISIONAL tag, CSV export (SIMULATED-4C3)', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const { ctx, page, restHits } = await personaContext(browser, 'labdir');
  const steps: Record<string, unknown>[] = [];
  try {
    for (const pg of REPORT_PAGES) {
      for (const locale of ['en', 'ar'] as const) {
        await page.goto(`/${locale}${pg.route}`, { waitUntil: 'load', timeout: 60_000 });
        await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
        const body = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
        const title = (await page.locator('h1').first().innerText()).trim();
        const provisional = body.includes('PROVISIONAL') || body.includes('مؤقت');
        const std21 = body.includes('Source') || body.includes('المصدر');
        const moduleError = MODULE_ERROR.test(body);
        const serverError = /Application error|Internal Server Error/i.test(body);
        const csvLink = page.locator('a[href*="format=csv"]');
        const linkCount = await csvLink.count();
        const [download] = await Promise.all([
          page.waitForEvent('download', { timeout: 60_000 }),
          csvLink.first().click(),
        ]);
        const csvPath = await download.path();
        const csv = fs.readFileSync(csvPath, 'utf8');
        const csvStd21 = csv.includes('STD-21');
        const csvProvisional = csv.includes('PROVISIONAL');
        const csvName = download.suggestedFilename();
        steps.push({ id: pg.id, locale, title, provisional, std21, linkCount, csvName, csvStd21, csvProvisional,
          csv_lines: csv.split('\n').length, moduleError, serverError, dir: await page.evaluate(() => document.documentElement.dir) });
        expect(title.length, `${pg.id} ${locale}: title`).toBeGreaterThan(0);
        expect(provisional, `${pg.id} ${locale}: PROVISIONAL tag`).toBe(true);
        expect(std21, `${pg.id} ${locale}: STD-21 block`).toBe(true);
        expect(linkCount, `${pg.id} ${locale}: CSV link`).toBe(1);
        expect(csvStd21, `${pg.id} ${locale}: CSV STD-21 header`).toBe(true);
        expect(csvProvisional, `${pg.id} ${locale}: CSV PROVISIONAL tag`).toBe(true);
        expect(csvName.endsWith('-PROVISIONAL.csv'), `${pg.id} ${locale}: CSV file name`).toBe(true);
        expect(moduleError || serverError, `${pg.id} ${locale}: no error state`).toBe(false);
      }
    }
    expect(restHits.length, 'zero /rest/v1/ requests').toBe(0);
  } finally {
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(`${evidenceDir}/report_flow_4c3.json`, JSON.stringify({ persona: 'labdir', rest_requests: restHits.length, steps }, null, 1));
    await ctx.close();
  }
});
