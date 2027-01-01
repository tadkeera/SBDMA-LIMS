import { defineConfig } from "@playwright/test";
// Station 5C-2 (DEC-97). Separate from the 4C and 5C-1 configs (evidence isolation). Tests are tagged SIMULATED-5C2.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w5-5c2/**/*.spec.ts"],
  outputDir: "../tests/evidence/w5-5c2/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w5-5c2/playwright_5c2.json" }]],
  timeout: 1_500_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
