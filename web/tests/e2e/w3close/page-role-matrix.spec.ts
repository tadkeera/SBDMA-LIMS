// Wave 3 unified close (owner directive 2026-12-31): page-by-role matrix for the 43 wave-3 pages (M06 15, M08 9, M09 9, M10 10).
// For each persona, each page: no HTTP 500, no "Application error", blocked pages show the Forbidden state, allowed pages do not,
// and the browser makes zero /rest/v1/ requests. Expected visibility comes from the approved registry (lib/w1/pages.ts).
// Mismatches are recorded in the evidence file and fail the test.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { personaContext, type Persona } from '../oq/helpers';
import { W1_PAGES } from '../../../lib/w1/pages';

const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w3-close');
const W3_MODULES = ['M06', 'M08', 'M09', 'M10'];
const PAGES = W1_PAGES.filter((p) => W3_MODULES.includes(p.module));

// Persona -> database role used by the registry. Admin is treated as SUPER_ADMIN (documented assumption).
const DB_ROLE: Record<Persona, string> = {
  admin: 'SUPER_ADMIN', analyst: 'ANALYST', qa: 'QA_OFFICER', reception: 'RECEPTION_OFFICER',
  dept: 'DEPT_MANAGER', trainco: 'TRAINING_COORDINATOR', instoff: 'INSTRUMENT_OFFICER', inventory: 'INVENTORY_OFFICER',
};
const PERSONAS = Object.keys(DB_ROLE) as Persona[];
const FORBIDDEN_EN = 'You do not have permission to view this page.';
const FORBIDDEN_AR = 'لا تملك صلاحية عرض هذه الصفحة';

const allowedFor = (p: (typeof PAGES)[number], persona: Persona) =>
  p.roles === 'any' || p.roles.includes(DB_ROLE[persona]);

const results: Record<string, unknown> = { pages: PAGES.length, rows: [] as unknown[] };

test.describe.serial('wave-3 page-by-role matrix', () => {
  test('the registry holds the 43 approved wave-3 pages', () => {
    expect(PAGES.length).toBe(43);
    expect(new Set(PAGES.map((p) => p.id)).size).toBe(43);
  });

  for (const who of PERSONAS) {
    test(`matrix for ${who} (en)`, async ({ browser }) => {
      test.setTimeout(900_000);
      const { ctx, page } = await personaContext(browser, who);
      const hits: string[] = [];
      page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
      const rows: Record<string, unknown>[] = [];
      const mismatches: string[] = [];
      for (const p of PAGES) {
        const res = await page.goto(`/en${p.route}`, { waitUntil: 'networkidle' });
        const status = res?.status() ?? 0;
        const body = (await page.locator('body').innerText().catch(() => '')) ?? '';
        const forbidden = body.includes(FORBIDDEN_EN);
        const allowed = allowedFor(p, who);
        const appError = body.includes('Application error');
        const ok = status < 500 && !appError && forbidden === !allowed;
        if (!ok) mismatches.push(`${who} ${p.id} status=${status} allowed=${allowed} forbiddenShown=${forbidden} appError=${appError}`);
        rows.push({ persona: who, page: p.id, route: p.route, status, allowed, forbidden_shown: forbidden, app_error: appError, pass: ok });
      }
      results[`rest_v1_hits_${who}`] = hits.length;
      results[`rows_${who}`] = rows.length;
      (results.rows as unknown[]).push(...rows);
      fs.mkdirSync(evidenceDir, { recursive: true });
      fs.writeFileSync(path.join(evidenceDir, 'page_role_matrix.json'), JSON.stringify(results, null, 2));
      expect(hits, `/rest/v1/ requests for ${who}`).toEqual([]);
      expect(mismatches, `mismatches for ${who}`).toEqual([]);
      await ctx.close();
    });
  }

  test('ar/RTL renders the 43 pages for qa without errors', async ({ browser }) => {
    test.setTimeout(900_000);
    const { ctx, page } = await personaContext(browser, 'qa');
    const hits: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/rest/v1/')) hits.push(r.url()); });
    const bad: string[] = [];
    let rtl = 0;
    for (const p of PAGES) {
      const res = await page.goto(`/ar${p.route}`, { waitUntil: 'networkidle' });
      const status = res?.status() ?? 0;
      const body = (await page.locator('body').innerText().catch(() => '')) ?? '';
      const dir = await page.evaluate(() => document.documentElement.getAttribute('dir'));
      if (dir === 'rtl') rtl++;
      if (status >= 500 || body.includes('Application error')) bad.push(`${p.id} ${status}`);
    }
    results.ar_qa = { pages: PAGES.length, rtl_pages: rtl, errors: bad, rest_v1_hits: hits.length };
    fs.writeFileSync(path.join(evidenceDir, 'page_role_matrix.json'), JSON.stringify(results, null, 2));
    expect(bad).toEqual([]);
    expect(hits).toEqual([]);
    expect(rtl).toBe(PAGES.length);
    await ctx.close();
  });
});
