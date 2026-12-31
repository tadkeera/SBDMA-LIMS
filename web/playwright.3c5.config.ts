import { defineConfig } from '@playwright/test';
import path from 'node:path';

// Station 3C-5 (M09 stability) click-through tests. Own output folder: do NOT reuse the Station 1C, 3C-3 or 3C-4 folders (tests/evidence/oq-latest).
const evidenceDir = path.resolve(__dirname, '../tests/evidence/w3-3c5');

export default defineConfig({
  testDir: './tests/e2e/3c5',
  outputDir: path.join(evidenceDir, 'artifacts'),
  timeout: 180_000,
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
