// Shared helpers for OQ E2E tests. Credentials are read from the demo file at runtime and never printed.
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

const CREDS = process.env.DEMO_CREDENTIALS_FILE ?? '/home/user/work/demo_credentials.txt';
const ACCOUNTS: Record<string, string> = {
  admin: 'demo.admin@example.com',
  analyst: 'demo.analyst@example.com',
  qa: 'demo.qa@example.com',
};

function passwordFor(email: string): string {
  const line = fs.readFileSync(CREDS, 'utf8').split('\n').find((l) => l.startsWith(email + ' / '));
  if (!line) throw new Error('no demo credentials for ' + email);
  return line.slice(email.length + 3).split('   (role')[0];
}

export async function login(page: Page, role: 'admin' | 'analyst' | 'qa') {
  const email = ACCOUNTS[role];
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(passwordFor(email));
  await page.locator('button.primary[type="submit"]').click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
}

// Evidence file path under tests/evidence/oq-latest/ (created by the Playwright config).
export function ev(name: string): string {
  return path.resolve(__dirname, '../../../../tests/evidence/oq-latest', name);
}
