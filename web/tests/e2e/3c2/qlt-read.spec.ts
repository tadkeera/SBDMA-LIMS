import { test, expect, type Page } from '@playwright/test';
import { personaContext, type Persona } from '../oq/helpers';

// Station 3C-2 (M06 QLT) read-only smoke: pages render, no direct /rest/v1/ calls from the browser, GET routes answer.
const PAGES = ['oos', 'oos-inv', 'root', 'actions', 'dev', 'capa', 'capa-eff', 'qa-review', 'qc'];
const ROUTES = ['/api/v1/wf3/capa', '/api/v1/wf3/quality-events', '/api/v1/wf3/calculation-versions'];

function watchRest(page: Page) {
  const hits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
  return hits;
}

const WHO: Persona[] = ['qa', 'analyst'];

for (const who of WHO) {
  test.describe(`3C-2 read smoke as ${who}`, () => {
    for (const p of PAGES) {
      test(`/qlt/${p} renders without browser REST calls`, async ({ browser }) => {
        const { ctx, page } = await personaContext(browser, who);
        const hits = watchRest(page);
        const res = await page.goto(`/en/qlt/${p}`, { waitUntil: 'networkidle' });
        expect(res?.status() ?? 0).toBeLessThan(500);
        await expect(page.locator('body')).not.toContainText('Application error');
        expect(hits).toEqual([]);
        await ctx.close();
      });
    }
    test('GET routes answer for ' + who, async ({ browser }) => {
      const { ctx, page } = await personaContext(browser, who);
      for (const r of ROUTES) {
        const res = await page.request.get(r);
        expect(res.status(), r).toBeLessThan(500);
      }
      await ctx.close();
    });
  });
}
