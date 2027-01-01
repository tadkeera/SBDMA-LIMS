import { defineConfig } from "@playwright/test";
// Station 5C-1 (DEC-96). Separate from the earlier station configs (evidence isolation). Tests are tagged SIMULATED-5C1.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w5-5c1/**/*.spec.ts"],
  outputDir: "../tests/evidence/w5-5c1/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w5-5c1/playwright_5c1.json" }]],
  timeout: 1_500_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
