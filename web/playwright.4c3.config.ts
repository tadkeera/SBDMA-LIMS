import { defineConfig } from "@playwright/test";
// Station 4C-3 (DEC-89). Separate from the 4C-1 and 4C-2 configs (evidence isolation). Tests are tagged SIMULATED-4C3.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w4-4c3/**/*.spec.ts"],
  outputDir: "../tests/evidence/w4-4c3/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w4-4c3/playwright_4c3.json" }]],
  timeout: 1_500_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
