import { defineConfig } from "@playwright/test";
// Wave 4 close (DEC-91): the single AT-07 browser proof. Tag SIMULATED-W4CLOSE-AT07. Evidence stays in tests/evidence/w4-close/.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/w4-close/**/*.spec.ts"],
  outputDir: "../tests/evidence/w4-close/pw-artifacts",
  reporter: [["line"], ["json", { outputFile: "../tests/evidence/w4-close/playwright_at07.json" }]],
  timeout: 600_000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", actionTimeout: 30_000, navigationTimeout: 60_000 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
