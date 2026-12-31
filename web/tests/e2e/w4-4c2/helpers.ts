// Station 4C-2 browser helpers (DEC-88). Credentials are read silently from the credential files at run time.
// They are never printed or written to evidence. Personas map to the demo and test accounts of the database.
import fs from 'node:fs';
import path from 'node:path';
import type { Browser, BrowserContext, Page } from '@playwright/test';

const DEMO_CREDS = process.env.DEMO_CREDENTIALS_FILE ?? '/home/user/work/demo_credentials.txt';
const TEST_CREDS = process.env.TEST_CREDENTIALS_FILE ?? '/home/user/work/test_accounts_credentials.txt';

export type Persona = 'admin' | 'analyst' | 'qa' | 'trainco' | 'tech' | 'approver' | 'labdir' | 'auditor' | 'dept' | 'reception';

export const ACCOUNTS: Record<Persona, { email: string; db_role: string }> = {
  admin: { email: 'demo.admin@example.com', db_role: 'SUPER_ADMIN' },
  analyst: { email: 'demo.analyst@example.com', db_role: 'ANALYST' },
  qa: { email: 'demo.qa@example.com', db_role: 'QA_OFFICER' },
  trainco: { email: 'training-coordinator.test@sbdma-lims.invalid', db_role: 'TRAINING_COORDINATOR' },
  tech: { email: 'tech-reviewer.test@sbdma-lims.invalid', db_role: 'TECH_REVIEWER' },
  approver: { email: 'auth-approver.test@sbdma-lims.invalid', db_role: 'AUTH_APPROVER' },
  labdir: { email: 'lab-director.test@sbdma-lims.invalid', db_role: 'LAB_DIRECTOR' },
  auditor: { email: 'auditor.test@sbdma-lims.invalid', db_role: 'AUDITOR' },
  dept: { email: 'dept-manager.test@sbdma-lims.invalid', db_role: 'DEPT_MANAGER' },
  reception: { email: 'reception.test@sbdma-lims.invalid', db_role: 'RECEPTION_OFFICER' },
};

export function passwordFor(who: Persona): string {
  const email = ACCOUNTS[who].email;
  for (const file of [DEMO_CREDS, TEST_CREDS]) {
    if (!fs.existsSync(file)) continue;
    // Structure only: the email, a slash separator, then the password token. Values are never logged.
    const re = new RegExp(email.split('.').join('\\.') + '\\s*/\\s*(\\S+)');
    for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = re.exec(l);
      if (m) return m[1].replace(/[()]/g, '');
    }
  }
  throw new Error('no credentials for persona ' + who);
}

/** Signs in through the login form (English locale) and waits for the dashboard. */
export async function login(page: Page, who: Persona): Promise<void> {
  await page.goto('/en/auth/login');
  await page.locator('#email').fill(ACCOUNTS[who].email);
  await page.locator('#password').fill(passwordFor(who));
  await page.locator('button.primary[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.includes('/auth/login'), { timeout: 60_000 });
}

/** Browser context for one persona; counts direct PostgREST requests (must stay zero). */
export async function personaContext(browser: Browser, who: Persona): Promise<{ ctx: BrowserContext; page: Page; restHits: string[] }> {
  const ctx = await browser.newContext({ baseURL: process.env.BASE_URL ?? 'http://localhost:3000' });
  const page = await ctx.newPage();
  const restHits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) restHits.push(r.url()); });
  await login(page, who);
  return { ctx, page, restHits };
}

/** Anonymous context (no session cookies) with the same /rest/v1/ counter. */
export async function anonymousContext(browser: Browser): Promise<{ ctx: BrowserContext; page: Page; restHits: string[] }> {
  const ctx = await browser.newContext({ baseURL: process.env.BASE_URL ?? 'http://localhost:3000' });
  const page = await ctx.newPage();
  const restHits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) restHits.push(r.url()); });
  return { ctx, page, restHits };
}

export const evidenceDir = path.resolve(__dirname, '../../../../tests/evidence/w4-4c2');
export const REPO_ROOT = path.resolve(__dirname, '../../../..');
