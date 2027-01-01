// Station 6C-2 browser evidence config (owner file 39). Separate from playwright.config.ts (OQ) and from the 6C-1 config,
// so the OQ output folder (tests/evidence/oq-latest) and the 6C-1 evidence are not touched. Outputs go to tests/evidence/w6-6c2/ only.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e/w6c2",
  outputDir: "../tests/evidence/w6-6c2/pw-output",
  timeout: 1_500_000,
  workers: 1,
  fullyParallel: false,
  reporter: [
    ["list"],
    ["json", { outputFile: "../tests/evidence/w6-6c2/playwright-w6c2.json" }],
  ],
  use: {
    baseURL: process.env.SMOKE_BASE ?? "http://localhost:3000",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
