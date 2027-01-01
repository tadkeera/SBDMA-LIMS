// Wave 4 close, AT-07 browser proof (DEC-91). Tag SIMULATED-W4CLOSE-AT07.
// Sample A: analyst enters 25 (spec 10..20) in the result form. Expect: server FAIL, OOS case opened, sample OOS_Hold,
//           visible in the UI (samples list and OOS register), 0 /rest/v1/ requests.
// Sample B (PASS control): analyst enters 15. Expect: PASS, no OOS case, sample stays In_Testing.
// Fixture: tools/w4close_at07_fixture.py (SIMULATED rows, never deleted, DEC-09).
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { personaContext } from "../w4-4c2/helpers";

const EVID = path.resolve(__dirname, "../../../../tests/evidence/w4-close");
const fx = JSON.parse(fs.readFileSync(path.join(EVID, "at07_fixture.json"), "utf8"));
const A = fx.A, B = fx.B;
type Step = Record<string, unknown>;
const steps: Step[] = [];

async function enterResult(page: import("@playwright/test").Page, lang: "en", s: typeof A, value: string) {
  await page.goto(`/${lang}/les/results?run=${s.run_id}&assignment=${s.assignment_id}`, { waitUntil: "load" });
  const form = page.locator("form.api-form").first();
  await expect(form).toBeVisible({ timeout: 60_000 });
  await form.locator('select[name="test_definition_id"]').selectOption(fx.test_definition_id);
  await form.locator('input[name="value_numeric"]').fill(value);
  const respP = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/api/v1/wf3/results"), { timeout: 60_000 });
  await form.getByRole("button", { name: "Save result" }).click();
  const resp = await respP;
  const body = await resp.json().catch(() => ({}));
  return { status: resp.status(), body };
}

test("AT-07 browser proof: FAIL opens OOS and sets OOS_Hold; PASS control does not (SIMULATED-W4CLOSE-AT07)", async ({ browser }) => {
  test.setTimeout(600_000);
  const { ctx, page, restHits } = await personaContext(browser, "analyst");
  try {
    // 1. FAIL entry on sample A
    const fail = await enterResult(page, "en", A, "25");
    const failOut = (fail.body as any)?.spec_outcome ?? (fail.body as any)?.data?.spec_outcome ?? null;
    const oosId = (fail.body as any)?.oos_case_id ?? (fail.body as any)?.data?.oos_case_id ?? null;
    steps.push({ step: "enter 25 on A (spec 10..20) via result form", http: fail.status, spec_outcome: failOut, oos_case_id: oosId });
    expect(fail.status, "FAIL entry accepted").toBeLessThan(300);
    expect(failOut, "server classifies as FAIL").toBe("FAIL");
    expect(oosId, "OOS case opened").toBeTruthy();
    await expect(page.locator("table").first()).toContainText("25.00", { timeout: 30_000 });

    // 2. sample A status in the UI (samples list search, exact match)
    await page.goto(`/en/dashboard/samples?q=${encodeURIComponent(A.sample_no)}`, { waitUntil: "load" });
    const rowA = page.locator(`td[dir="ltr"]:text-is("${A.sample_no}")`).first();
    await expect(rowA).toBeVisible({ timeout: 30_000 });
    const statusA = (await rowA.locator("xpath=..").locator("td").nth(4).innerText()).trim();
    steps.push({ step: "samples list shows sample A status", sample_no: A.sample_no, status: statusA });
    expect(statusA, "sample A is OOS_Hold").toBe("OOS_Hold");

    // 3. OOS register shows the case for sample A (analyst is allowed on PG-QLT-OOS)
    await page.goto("/en/qlt/oos", { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
    // The register shows the short case ID (first 8 chars, lib/w1/les short()) and not the sample number.
    const shortId = String(oosId).slice(0, 8);
    const oosVisible = (await page.locator("body").innerText()).includes(shortId);
    steps.push({ step: "OOS register lists the new OOS case", oos_case_id: oosId, short_id: shortId, visible: oosVisible });
    expect(oosVisible, "OOS register shows the new case").toBe(true);

    // 4. PASS control on sample B
    const pass = await enterResult(page, "en", B, "15");
    const passOut = (pass.body as any)?.spec_outcome ?? (pass.body as any)?.data?.spec_outcome ?? null;
    const passOos = (pass.body as any)?.oos_case_id ?? (pass.body as any)?.data?.oos_case_id ?? null;
    steps.push({ step: "enter 15 on B (PASS control)", http: pass.status, spec_outcome: passOut, oos_case_id: passOos });
    expect(passOut).toBe("PASS");
    expect(passOos).toBeFalsy();
    await page.goto(`/en/dashboard/samples?q=${encodeURIComponent(B.sample_no)}`, { waitUntil: "load" });
    const rowB = page.locator(`td[dir="ltr"]:text-is("${B.sample_no}")`).first();
    await expect(rowB).toBeVisible({ timeout: 30_000 });
    const statusB = (await rowB.locator("xpath=..").locator("td").nth(4).innerText()).trim();
    steps.push({ step: "samples list shows sample B status", sample_no: B.sample_no, status: statusB });
    expect(statusB).toBe("In_Testing");

    expect(restHits.length, "zero /rest/v1/ requests").toBe(0);
  } finally {
    fs.mkdirSync(EVID, { recursive: true });
    fs.writeFileSync(path.join(EVID, "at07_browser.json"),
      JSON.stringify({ tag: fx.A.sample_no.replace(/-A$/, ""), tag_note: "SIMULATED-W4CLOSE-AT07", rest_requests: restHits.length, steps }, null, 1));
    await ctx.close();
  }
});
