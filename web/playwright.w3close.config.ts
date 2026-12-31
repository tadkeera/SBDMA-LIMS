import { defineConfig } from "@playwright/test";
// Wave 3 unified close (owner directive, 2026-12-31). Separate from the 3C-4 and 3C-5 configs (evidence isolation).
export default defineConfig({
  testDir: "./tests",
  testMatch: ["unit/**/*.spec.ts", "e2e/w3close/**/*.spec.ts"],
  outputDir: "../tests/evidence/w3-close/pw-artifacts",
  reporter: [["list"], ["json", { outputFile: "../tests/evidence/w3-close/playwright_w3close.json" }]],
  timeout: 180_000,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
