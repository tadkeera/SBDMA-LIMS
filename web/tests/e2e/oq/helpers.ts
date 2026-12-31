// Shared helpers for OQ E2E tests. Credentials are read from the credentials files at runtime and never printed.
import fs from 'node:fs';
import path from 'node:path';
import { request as pwRequest, type Browser, type BrowserContext, type Page } from '@playwright/test';

const DEMO_CREDS = process.env.DEMO_CREDENTIALS_FILE ?? '/home/user/work/demo_credentials.txt';
const TEST_CREDS = process.env.TEST_CREDENTIALS_FILE ?? '/home/user/work/test_accounts_credentials.txt';
const BASE = process.env.SMOKE_BASE ?? 'http://localhost:3000';
export const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export type Role = 'admin' | 'analyst' | 'qa';
export type Persona = Role | 'reception' | 'dept' | 'trainco' | 'instoff' | 'inventory';
// Station 4C-1 (DEC-87): M11 review personas. Kept apart from Persona so existing maps typed as Record<Persona, string> stay valid.
export type ReviewPersona = 'tech' | 'approver' | 'labdir' | 'auditor';
type AnyPersona = Persona | ReviewPersona;

const ACCOUNTS: Record<AnyPersona, string> = {
  admin: 'demo.admin@example.com',
  analyst: 'demo.analyst@example.com',
  qa: 'demo.qa@example.com',
  reception: 'reception.test@sbdma-lims.invalid',
  dept: 'dept-manager.test@sbdma-lims.invalid',
  trainco: 'training-coordinator.test@sbdma-lims.invalid',
  instoff: 'instrument-officer.test@sbdma-lims.invalid',
  inventory: 'inventory-officer.test@sbdma-lims.invalid',
  tech: 'tech-reviewer.test@sbdma-lims.invalid',
  approver: 'auth-approver.test@sbdma-lims.invalid',
  labdir: 'lab-director.test@sbdma-lims.invalid',
  auditor: 'auditor.test@sbdma-lims.invalid',
};

function passwordFor(email: string): string {
  for (const file of [DEMO_CREDS, TEST_CREDS]) {
    if (!fs.existsSync(file)) continue;
    const line = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(email + ' / '));
    if (line) return line.slice(email.length + 3).split('   (')[0];
  }
  throw new Error('no credentials for ' + email);
}

export async function login(page: Page, role: AnyPersona) {
  const email = ACCOUNTS[role];
  await page.goto('/ar/auth/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(passwordFor(email));
  await page.locator('button.primary[type="submit"]').click();
  await page.waitForURL(/\/ar\/dashboard/, { timeout: 30000 });
}

// Evidence file path under tests/evidence/oq-latest/ (created by the Playwright config).
export function ev(name: string): string {
  return path.resolve(__dirname, '../../../../tests/evidence/oq-latest', name);
}

// ---- Gated Wave 1 writes (RUN_MUTATING_OQ=1) -------------------------------------------------
export const MUTATING = process.env.RUN_MUTATING_OQ === '1';
export const MUTATING_SKIP = 'GATED: RUN_MUTATING_OQ=1 not set. Happy-path writes run only in a controlled OQ run (DEC-64, Station 1C).';

function utcStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}`;
}
/** Run prefix shared by every record of one run: OQ-W1-<YYYYMMDD-HHMM> (UTC). Set OQ_W1_RUN to reuse a run. */
export const RUN = process.env.OQ_W1_RUN || `OQ-W1-${utcStamp()}`;

/** Opens a browser context signed in as the persona. The context request object carries the same session cookies. */
export async function personaContext(browser: Browser, who: AnyPersona): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ baseURL: BASE });
  const page = await ctx.newPage();
  await login(page, who);
  return { ctx, page };
}

/** Access token of the signed-in session, read from the sb-*-auth-token cookie (chunked or not). Never printed. */
export async function accessTokenOf(ctx: BrowserContext): Promise<string> {
  const cookies = (await ctx.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (cookies.length === 0) throw new Error('no session cookie');
  const raw = cookies.map((c) => c.value).join('').replace(/^base64-/, '');
  return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')).access_token as string;
}

/** Direct PostgREST read as the signed-in user (RLS applies). */
export async function restGet<T = unknown>(token: string, pathAndQuery: string): Promise<T> {
  const r = await fetch(`${SUPA}/rest/v1/${pathAndQuery}`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`REST ${pathAndQuery} -> ${r.status}`);
  return (await r.json()) as T;
}

/** Direct PostgREST write attempt (used only to prove the write is refused). Returns the HTTP status. */
export async function restWriteStatus(token: string, method: 'PATCH' | 'DELETE', pathAndQuery: string, body?: unknown): Promise<number> {
  const r = await fetch(`${SUPA}/rest/v1/${pathAndQuery}`, {
    method,
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return r.status;
}

export { pwRequest };

type Entry = { at: string; step: string; method?: string; path?: string; status?: number; outcome: 'PASS' | 'FAIL'; note?: string };

/** Appends one evidence entry to tests/evidence/oq-latest/w1-mutating-<RUN>.json. No tokens or keys are written. */
export function record(entry: Entry) {
  const file = ev(`w1-${RUN}.json`);
  const doc = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : { run: RUN, marker: 'SIMULATED', gate: 'RUN_MUTATING_OQ=1', entries: [] as Entry[] };
  doc.entries.push({ ...entry, at: entry.at, when: new Date().toISOString() });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(doc, null, 1), 'utf8');
}
