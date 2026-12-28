import { defineConfig } from '@playwright/test';
import path from 'node:path';

const evidenceDir = path.resolve(__dirname, '../tests/evidence/oq-latest');

export default defineConfig({
  testDir: './tests/e2e/oq',
  outputDir: path.join(evidenceDir, 'artifacts'),
  timeout: 90_000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(evidenceDir, 'e2e-results.json') }],
  ],
  use: {
    baseURL: process.env.SMOKE_BASE ?? 'http://localhost:3000',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
