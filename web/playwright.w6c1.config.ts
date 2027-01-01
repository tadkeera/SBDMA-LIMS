// Station 6C-1 browser evidence config. Separate from playwright.config.ts (OQ), so the OQ output folder is not touched.
// Outputs go to tests/evidence/w6-6c1/ only.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e/w6c1",
  outputDir: "../tests/evidence/w6-6c1/pw-output",
  timeout: 1_500_000,
  workers: 1,
  fullyParallel: false,
  reporter: [
    ["list"],
    ["json", { outputFile: "../tests/evidence/w6-6c1/playwright-w6c1.json" }],
  ],
  use: {
    baseURL: process.env.SMOKE_BASE ?? "http://localhost:3000",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
