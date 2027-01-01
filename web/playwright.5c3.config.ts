import { defineConfig } from "@playwright/test";
// Station 5C-3 (DEC-98). Separate from the 4C, 5C-1 and 5C-2 configs (evidence isolation). Tests are tagged SIMULATED-5C3.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w5-5c3/**/*.spec.ts"],
  outputDir: "../tests/evidence/w5-5c3/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w5-5c3/playwright_5c3.json" }]],
  timeout: 1_500_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
