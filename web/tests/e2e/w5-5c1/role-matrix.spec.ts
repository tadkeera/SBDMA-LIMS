// Station 5C-1 (DEC-96): browser role matrix for the 12 M15 screens, for five personas, in ar (RTL) and en (LTR).
// Allowed roles must see the screen without a refusal or data error. Other roles must see the Forbidden state.
// Zero /rest/v1/ requests. Evidence: tests/evidence/w5-5c1/role_matrix_5c1.json (no credentials).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, evidenceDir, M15_SCREENS, DENIED_RE, MODULE_ERROR_RE, login, type Persona } from './helpers';

const PERSONAS: { who: Persona; role: string }[] = [
  { who: 'admin', role: 'SUPER_ADMIN' },
  { who: 'auditor', role: 'AUDITOR' },
  { who: 'qa', role: 'QA_OFFICER' },
  { who: 'labdir', role: 'LAB_DIRECTOR' },
  { who: 'analyst', role: 'ANALYST' },
];

test('role matrix: 12 M15 screens, 5 personas, ar and en, zero /rest/v1/ (SIMULATED-5C1)', async ({ browser }) => {
  test.setTimeout(3_000_000);
  const rows: Record<string, unknown>[] = [];
  const failures: string[] = [];
  let restTotal = 0;
  const relogins: string[] = [];
  try {
    for (const p of PERSONAS) {
      const { ctx, page, restHits } = await personaContext(browser, p.who);
      try {
        for (const s of M15_SCREENS) {
          const allowed = s.roles.includes(p.role);
          for (const locale of ['en', 'ar'] as const) {
            await page.goto(`/${locale}${s.route}`, { waitUntil: 'load', timeout: 60_000 });
            if (/\/auth\/login/.test(page.url())) {
              // Observed flake: the session was redirected to sign-in mid-run. Re-sign in, record it, and load again.
              relogins.push(`${p.who} ${s.id} ${locale}`);
              await login(page, p.who);
              await page.goto(`/${locale}${s.route}`, { waitUntil: 'load', timeout: 60_000 });
            }
            await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
            const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
            const denied = DENIED_RE.test(body);
            const moduleError = MODULE_ERROR_RE.test(body);
            const h1 = (await page.locator('h1').first().innerText().catch(() => '')).trim();
            const dir = await page.evaluate(() => document.documentElement.dir);
            const rowOk = allowed ? (!denied && !moduleError && h1.length > 0) : denied;
            rows.push({ persona: p.who, role: p.role, id: s.id, locale, allowed, denied, moduleError, h1, dir, pass: rowOk });
            if (!rowOk) failures.push(`${p.who} ${s.id} ${locale}: allowed=${allowed} denied=${denied} moduleError=${moduleError}`);
            const wantDir = locale === 'ar' ? 'rtl' : 'ltr';
            if (dir !== wantDir) failures.push(`${p.who} ${s.id} ${locale}: dir=${dir}`);
          }
        }
        restTotal += restHits.length;
      } finally {
        await ctx.close();
      }
    }
  } finally {
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(`${evidenceDir}/role_matrix_5c1.json`, JSON.stringify({ rest_requests: restTotal, relogins, rows, failures }, null, 1));
  }
  expect(failures, 'role matrix failures').toEqual([]);
  expect(restTotal, 'zero /rest/v1/ requests').toBe(0);
});
