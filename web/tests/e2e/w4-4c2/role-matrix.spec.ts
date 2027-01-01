// Station 4C-2 (DEC-88): role matrix for the M12 screens and the certificates module, in ar and en.
// Expected outcome comes from the approved roles (PG-COA-* in lib/w1/pages.ts and the six certificate roles).
// Asserts per row: allowed roles render, others see the standard Forbidden state, the certificates module shows no load
// error, the action form (issue, revoke) appears only for AUTH_APPROVER, and direction matches the locale.
// Zero /rest/v1/ requests per session. Evidence: tests/evidence/w4-4c2/role_matrix_4c2.json.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, evidenceDir, ACCOUNTS, type Persona } from './helpers';

const SIX = ['AUTH_APPROVER', 'QA_OFFICER', 'LAB_DIRECTOR', 'DEPT_MANAGER', 'AUDITOR', 'RECEPTION_OFFICER'];
const PAGES = [
  { route: '/coa/builder', id: 'PG-COA-BUILDER', roles: ['AUTH_APPROVER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'], form: 'AUTH_APPROVER' },
  { route: '/coa/versions', id: 'PG-COA-VERSIONS', roles: SIX, form: null },
  { route: '/coa/revoke', id: 'PG-COA-REVOKE', roles: ['AUTH_APPROVER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR'], form: 'AUTH_APPROVER' },
  { route: '/coa/verify', id: 'PG-COA-VERIFY', roles: null, form: null },            // public: every persona may see it
  { route: '/dashboard/m/certificates', id: 'MOD-CERTIFICATES', roles: SIX, form: null },
];
const PERSONAS: Persona[] = ['admin', 'analyst', 'qa', 'trainco', 'tech', 'approver', 'labdir', 'auditor', 'dept', 'reception'];
const LOCALES = ['ar', 'en'] as const;
const DENIED = { ar: ['لا تملك صلاحية عرض هذه الصفحة', 'لا تملك صلاحية عرض هذه الشاشة'], en: ['You do not have permission to view this page', 'You do not have permission to view this screen'] };
const MODULE_ERROR = /Could not load data|تعذر تحميل البيانات/;
const VIEW_ONLY = { ar: 'عرض فقط', en: 'View only' };

type Row = { persona: Persona; db_role: string; route: string; page: string; locale: string; allowed: boolean | null;
  outcome: string; action_form: boolean; dir: string; rest_requests: number; expected: string; match: boolean };
const rows: Row[] = [];

test('role matrix: 10 personas x 5 screens x ar/en (SIMULATED-4C2)', async ({ browser }) => {
  test.setTimeout(1_500_000);
  for (const who of PERSONAS) {
    const { ctx, page, restHits } = await personaContext(browser, who);
    try {
      for (const pg of PAGES) {
        for (const locale of LOCALES) {
          await page.goto(`/${locale}${pg.route}`, { waitUntil: 'load', timeout: 60_000 });
          await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
          const dir = await page.evaluate(() => document.documentElement.dir);
          const body = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
          const denied = DENIED[locale].some((t) => body.includes(t));
          const serverError = /Application error|Internal Server Error|This page could not be found/i.test(body);
          const moduleError = MODULE_ERROR.test(body);
          const actionForm = (await page.locator('#f-password').count()) > 0;
          const allowed = pg.roles === null ? null : pg.roles.includes(ACCOUNTS[who].db_role);
          let outcome: string;
          if (serverError) outcome = 'server_error';
          else if (moduleError) outcome = 'module_error';
          else if (denied) outcome = 'forbidden';
          else outcome = 'rendered';
          const expected = pg.roles === null ? 'rendered' : allowed ? 'rendered' : 'forbidden';
          // The action form is shown only when there is something to act on. An empty state is accepted for the approver.
          const emptyState = /No approved samples are waiting|No active versions to revoke|لا توجد عينات معتمدة|لا توجد نسخ نشطة/.test(body);
          const wantForm = allowed === true && ACCOUNTS[who].db_role === pg.form;
          const formOk = pg.form === null ? !actionForm : (wantForm ? (actionForm || emptyState) : !actionForm);
          const viewOnlyOk = !(allowed && pg.form && ACCOUNTS[who].db_role !== pg.form) || body.includes(VIEW_ONLY[locale]);
          const match = outcome === expected && formOk && viewOnlyOk && dir === (locale === 'ar' ? 'rtl' : 'ltr') && restHits.length === 0;
          rows.push({ persona: who, db_role: ACCOUNTS[who].db_role, route: pg.route, page: pg.id, locale, allowed, outcome, action_form: actionForm,
            dir, rest_requests: restHits.length, expected, match });
          expect(outcome, `${who} ${locale} ${pg.route}`).toBe(expected);
          expect(moduleError, `${who} ${locale} ${pg.route}: no module load error`).toBe(false);
          expect(serverError, `${who} ${locale} ${pg.route}: no server error`).toBe(false);
          expect(formOk, `${who} ${locale} ${pg.route}: action form only for AUTH_APPROVER`).toBe(true);
          expect(dir, `${who} ${locale} ${pg.route}: direction`).toBe(locale === 'ar' ? 'rtl' : 'ltr');
        }
      }
      expect(restHits.length, `${who}: /rest/v1/ requests`).toBe(0);
    } finally {
      await ctx.close();
    }
  }
  const summary = { total: rows.length, mismatches: rows.filter((r) => !r.match).length,
    rest_requests: rows.reduce((n, r) => n + r.rest_requests, 0), outcomes: rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.outcome]: (a[r.outcome] ?? 0) + 1 }), {}) };
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(`${evidenceDir}/role_matrix_4c2.json`, JSON.stringify({ summary, rows }, null, 1));
  expect(summary.mismatches).toBe(0);
});
