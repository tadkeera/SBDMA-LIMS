// Station 4C-3 (DEC-89): role matrix for the ten M14 screens, ten personas, ar and en.
// Expected outcome comes from the database role lists (wf_report_* in 0040) and the page gate in lib/w1/pages.ts.
// Per row: allowed roles render with the PROVISIONAL tag and CSV link, others see the standard Forbidden state, no module
// error or server error, direction matches the locale. Zero /rest/v1/ requests per session.
// Evidence: tests/evidence/w4-4c3/role_matrix_4c3.json.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, evidenceDir, ACCOUNTS, REPORT_PAGES, DENIED, MODULE_ERROR, type Persona } from './helpers';

const PERSONAS: Persona[] = ['admin', 'analyst', 'qa', 'trainco', 'tech', 'approver', 'labdir', 'auditor', 'dept', 'reception'];
const LOCALES = ['ar', 'en'] as const;

type Row = { persona: Persona; db_role: string; page: string; route: string; locale: string; allowed: boolean;
  outcome: string; provisional: boolean; csv_link: number; dir: string; rest_requests: number; expected: string; match: boolean };
const rows: Row[] = [];

test('role matrix: 10 personas x 10 M14 screens x ar/en (SIMULATED-4C3)', async ({ browser }) => {
  test.setTimeout(1_800_000);
  for (const who of PERSONAS) {
    const { ctx, page, restHits } = await personaContext(browser, who);
    try {
      const role = ACCOUNTS[who].db_role;
      for (const pg of REPORT_PAGES) {
        const allowed = pg.roles.includes(role);
        for (const locale of LOCALES) {
          await page.goto(`/${locale}${pg.route}`, { waitUntil: 'load', timeout: 60_000 });
          await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
          const dir = await page.evaluate(() => document.documentElement.dir);
          const body = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
          const denied = body.includes(DENIED[locale]);
          const serverError = /Application error|Internal Server Error|This page could not be found/i.test(body);
          const moduleError = MODULE_ERROR.test(body);
          const provisional = body.includes('PROVISIONAL') || body.includes('مؤقت');
          const csvLink = await page.locator('a[href*="format=csv"]').count();
          let outcome: string;
          if (serverError) outcome = 'server_error';
          else if (moduleError) outcome = 'module_error';
          else if (denied) outcome = 'forbidden';
          else outcome = 'rendered';
          const expected = allowed ? 'rendered' : 'forbidden';
          const screenOk = allowed ? (provisional && csvLink === 1) : csvLink === 0;
          const match = outcome === expected && screenOk && dir === (locale === 'ar' ? 'rtl' : 'ltr') && restHits.length === 0;
          rows.push({ persona: who, db_role: role, page: pg.id, route: pg.route, locale, allowed, outcome, provisional,
            csv_link: csvLink, dir, rest_requests: restHits.length, expected, match });
          expect(outcome, `${who} ${locale} ${pg.route}`).toBe(expected);
          expect(serverError, `${who} ${locale} ${pg.route}: no server error`).toBe(false);
          expect(moduleError, `${who} ${locale} ${pg.route}: no module error`).toBe(false);
          expect(screenOk, `${who} ${locale} ${pg.route}: PROVISIONAL tag and CSV link only where allowed`).toBe(true);
          expect(dir, `${who} ${locale} ${pg.route}: direction`).toBe(locale === 'ar' ? 'rtl' : 'ltr');
        }
      }
      expect(restHits.length, `${who}: /rest/v1/ requests`).toBe(0);
    } finally {
      await ctx.close();
    }
  }
  const summary = { total: rows.length, mismatches: rows.filter((r) => !r.match).length,
    rest_requests: rows.reduce((n, r) => n + r.rest_requests, 0),
    outcomes: rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.outcome]: (a[r.outcome] ?? 0) + 1 }), {}) };
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(`${evidenceDir}/role_matrix_4c3.json`, JSON.stringify({ summary, rows }, null, 1));
  expect(summary.mismatches).toBe(0);
});
