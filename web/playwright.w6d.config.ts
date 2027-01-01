// Station 6D-FIX browser evidence config (DEC-109). Separate from the OQ config so tests/evidence/oq-latest is not touched.
// Outputs go to tests/evidence/w6-6d-fix/ only.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e/w6d",
  outputDir: "../tests/evidence/w6-6d-fix/pw-output",
  timeout: 600_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"], ["json", { outputFile: "../tests/evidence/w6-6d-fix/playwright-w6d.json" }]],
  use: {
    baseURL: process.env.SMOKE_BASE ?? "http://localhost:3000",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
