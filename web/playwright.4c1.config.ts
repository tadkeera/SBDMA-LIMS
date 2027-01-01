import { defineConfig } from "@playwright/test";
// Station 4C-1 (DEC-87). Separate from the 3C and w3close configs (evidence isolation). Tests are tagged SIMULATED-4C1.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w4-4c1/**/*.spec.ts"],
  outputDir: "../tests/evidence/w4-4c1/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w4-4c1/playwright_4c1.json" }]],
  timeout: 1_200_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
