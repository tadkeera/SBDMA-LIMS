import { defineConfig } from '@playwright/test';
import path from 'node:path';

// Station 3C-1 (M06) click-through tests. Own output folder: do NOT reuse the Station 1C evidence folder (tests/evidence/oq-latest).
const evidenceDir = path.resolve(__dirname, '../tests/evidence/w3-3c1');

export default defineConfig({
  testDir: './tests/e2e/3c1',
  outputDir: path.join(evidenceDir, 'artifacts'),
  timeout: 120_000,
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
