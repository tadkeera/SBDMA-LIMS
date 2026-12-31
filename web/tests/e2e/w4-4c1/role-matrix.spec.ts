// Station 4C-1 (DEC-87): role matrix for the M11 screens, the QA review page, dash/exec and the certificates module.
// Expected outcome is taken from the registry (lib/w1/pages.ts roles). Each persona signs in once and visits each page in ar and en.
// Asserts: allowed roles do not see the permission message; other roles see it; the document direction matches the locale
// (rtl for ar, ltr for en); zero /rest/v1/ requests per session. Evidence: tests/evidence/w4-4c1/role_matrix_4c1.json.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, ACCOUNTS, evidenceDir, type Persona } from './helpers';

const PAGES = [
  { route: '/rev/inbox', id: 'PG-REV-INBOX', roles: ['TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR', 'DEPT_MANAGER'] },
  { route: '/rev/tech', id: 'PG-REV-TECH', roles: ['TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { route: '/rev/approval', id: 'PG-REV-APPROVAL', roles: ['AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR'] },
  { route: '/rev/sign', id: 'PG-REV-SIGN', roles: ['TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER'] },
  { route: '/qlt/qa-review', id: 'PG-QLT-QA-REVIEW', roles: ['QA_OFFICER', 'LAB_DIRECTOR', 'AUTH_APPROVER', 'AUDITOR'] },
  { route: '/dash/exec', id: 'PG-DASH-EXEC', roles: ['LAB_DIRECTOR', 'QA_OFFICER', 'AUTH_APPROVER', 'AUDITOR', 'DEPT_MANAGER'] },
  // Certificates module (lib/modules.ts, perm view). Outcome is recorded; no expected role is asserted beyond "no error page".
  { route: '/dashboard/m/certificates', id: 'MOD-CERTIFICATES', roles: null },
];
const PERSONAS: Persona[] = ['admin', 'analyst', 'qa', 'trainco', 'tech', 'approver', 'labdir', 'auditor', 'dept'];
const LOCALES = ['ar', 'en'] as const;
const FORBIDDEN = { ar: 'لا تملك صلاحية عرض هذه الصفحة', en: 'You do not have permission to view this page' };

type Row = { persona: Persona; db_role: string; route: string; page: string; locale: string; allowed: boolean | null; outcome: string; alerts: string[]; dir: string; rest_requests: number };
const rows: Row[] = [];

test('role matrix: 9 personas x 7 screens x ar/en (SIMULATED-4C1)', async ({ browser }) => {
  test.setTimeout(1_200_000);
  for (const who of PERSONAS) {
    const { ctx, page, restHits } = await personaContext(browser, who);
    try {
      for (const pg of PAGES) {
        for (const locale of LOCALES) {
          await page.goto(`/${locale}${pg.route}`, { waitUntil: 'load', timeout: 60_000 });
          await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
          const dir = await page.evaluate(() => document.documentElement.dir);
          const body = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
          const denied = body.includes(FORBIDDEN[locale]);
          const serverError = /Application error|Internal Server Error|This page could not be found/i.test(body);
          // Every role=alert message on the page is recorded (ErrorState, Forbidden, module error, blocked banner).
          // Empty role=alert nodes are Next.js's route announcer (no text) and are ignored.
          const alerts = (await page.locator('[role="alert"]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0);
          const invalidLink = alerts.some((t) => /رابط التوقيع غير صالح|signature link is not valid/.test(t));
          let outcome: string;
          // Module error (lib/w1 module screen): a plain paragraph, not role=alert, so it is matched by its text.
          const moduleError = /Could not load data|تعذر تحميل البيانات/.test(body);
          if (denied) outcome = 'forbidden';
          else if (serverError) outcome = 'server_error';
          else if (moduleError) outcome = 'module_error';
          else if (alerts.length && invalidLink) outcome = 'rendered_invalid_link_error';
          else if (alerts.length) outcome = 'rendered_with_alert';
          else outcome = 'rendered';
          const allowed = pg.roles === null ? null : pg.roles.includes(ACCOUNTS[who].db_role);
          rows.push({ persona: who, db_role: ACCOUNTS[who].db_role, route: pg.route, page: pg.id, locale, allowed, outcome, alerts, dir, rest_requests: restHits.length });
          // Expectations (registry roles): allowed -> rendered with no alert (the signature page shows its invalid-link error with no parameters);
          // not allowed -> forbidden. The certificates module has no registry role, so its outcome is recorded only.
          if (allowed !== null) {
            const expected = allowed ? (pg.route === '/rev/sign' ? 'rendered_invalid_link_error' : 'rendered') : 'forbidden';
            expect(outcome, `${who} ${locale} ${pg.route}`).toBe(expected);
          }
          expect(serverError, `${who} ${locale} ${pg.route} server error`).toBe(false);
          expect(dir, `${who} ${locale} ${pg.route} direction`).toBe(locale === 'ar' ? 'rtl' : 'ltr');
        }
      }
      expect(restHits, `${who} /rest/v1/ requests`).toEqual([]);
    } finally {
      await ctx.close();
    }
  }
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(`${evidenceDir}/role_matrix_4c1.json`, JSON.stringify({ count: rows.length, rows }, null, 2));
});
