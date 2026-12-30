// Browser (UI) tests: real clicks and submits through the React forms (GAP-W1-UI-FORM-E2E, AT-04, AT-05).
// Gated: RUN_MUTATING_OQ=1 (writes SIMULATED records). Run prefix OQ-W1-<stamp> (Wave 1 and shared), every record is tagged SIMULATED.
// Evidence: tests/evidence/oq-latest/w1-<RUN>.json (via record()) and screenshots in tests/evidence/oq-latest/artifacts.
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { personaContext, accessTokenOf, restGet, record, RUN, MUTATING, MUTATING_SKIP, login, ev } from './helpers';

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG = Buffer.from(PNG_B64, 'base64');

/** App user id (users.id) of the signed-in session, read through RLS. Never printed. */
async function ownAppUserId(ctx: BrowserContext): Promise<string> {
  const token = await accessTokenOf(ctx);
  const sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sub as string;
  const rows = await restGet<{ id: string }[]>(token, `users?select=id&auth_user_id=eq.${sub}`);
  if (!rows[0]?.id) throw new Error('own app user id not readable');
  return rows[0].id;
}

/** Form feedback only: non-empty status/alert regions (excludes Next.js's empty __next-route-announcer__ alert). */
function feedback(page: Page) {
  return page.locator('[role="status"], [role="alert"]:not(#__next-route-announcer__)').filter({ hasText: /\S/ });
}

/** Fills and submits the form that contains the given field id. Returns the form locator. */
function formWith(page: Page, fieldId: string) {
  return page.locator('form').filter({ has: page.locator(`#${fieldId}`) });
}

/** Local Aden time (UTC+3) for datetime-local inputs; CalibrationForm appends +03:00. */
function adenLocal(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86400000 + 3 * 3600000).toISOString().slice(0, 16);
}

function step(at: string, text: string, outcome: 'PASS' | 'FAIL', note?: string) {
  record({ at, step: text, outcome, note, method: 'UI', path: 'browser', status: undefined });
}

test.describe('Wave 1: registration form (GAP-W1-UI-FORM-E2E)', () => {
  test('W1-UI registration: reception saves a request through the form; a too-short reason is refused and shown', { tag: ['@SIMULATED', '@OQ-W1', '@GAP-W1-UI-FORM-E2E', '@PG-SMP-REQ-NEW'] }, async ({ browser }) => {
    test.skip(!MUTATING, MUTATING_SKIP);
    const { ctx, page } = await personaContext(browser, 'reception');
    try {
      await page.goto('/ar/smp/req-new');
      const form = formWith(page, 'f-requester_id');
      await expect(form).toBeVisible();
      await page.locator('#f-requester_id').selectOption({ index: 1 });
      await page.locator('#f-reason').fill(`${RUN} SIMULATED UI registration (form click)`);
      await form.locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('تم الحفظ بنجاح', { timeout: 20000 });
      step('W1-UI', 'reception saves a request through the form (success shown)', 'PASS');

      // The successful save redirects to the list; reopen the form for the refusal step.
      await page.goto('/ar/smp/req-new');
      await page.locator('#f-requester_id').selectOption({ index: 1 });
      await page.locator('#f-reason').fill('x');
      await formWith(page, 'f-reason').locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('VALIDATION', { timeout: 20000 });
      step('W1-UI', 'too-short reason refused by the server and shown (VALIDATION)', 'PASS');
      await page.screenshot({ path: ev('artifacts/ui-w1-registration-refusal.png') });
    } finally {
      await ctx.close();
    }
  });
});

test.describe('Wave 2: AT-05 competency and authorization (UI)', () => {
  test('AT-05 UI: self-assessment refused; another analyst assessed; self-authorization refused (method and instrument)', { tag: ['@AT-05', '@SIMULATED', '@OQ-W2', '@PG-TRN-COMPETENCY', '@PG-TRN-METHOD-AUTH', '@PG-TRN-INST-AUTH'] }, async ({ browser }) => {
    test.skip(!MUTATING, MUTATING_SKIP);
    const analyst = await personaContext(browser, 'analyst');
    const analystId = await ownAppUserId(analyst.ctx);
    await analyst.ctx.close();

    const { ctx, page } = await personaContext(browser, 'trainco');
    try {
      const selfId = await ownAppUserId(ctx);

      // Self-assessment: refused by the database (SELF_ASSESSMENT), shown in the form.
      await page.goto('/ar/trn/competency');
      await page.locator('#f-user_id').fill(selfId);
      await page.locator('#f-assessment_type').selectOption('PRACTICAL');
      await page.locator('#f-outcome').selectOption('COMPETENT');
      await page.locator('#f-valid_until').fill('2027-06-30');
      await formWith(page, 'f-user_id').locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('SELF_ASSESSMENT', { timeout: 20000 });
      step('AT-05', 'self-assessment refused in the form (SELF_ASSESSMENT)', 'PASS');

      // Another analyst: assessment saved through the form.
      await page.locator('#f-user_id').fill(analystId);
      await formWith(page, 'f-user_id').locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('تم الحفظ بنجاح', { timeout: 20000 });
      step('AT-05', 'competency assessment of another analyst saved through the form', 'PASS');

      // Self method authorization: refused (SELF_AUTHORIZATION).
      await page.goto('/ar/trn/method-auth');
      const mv = page.locator('#f-method_version_id option');
      const mvCount = await mv.count();
      if (mvCount < 2) {
        step('AT-05', 'self method authorization: no method version available in the form (open)', 'FAIL', 'no method versions in the database');
      } else {
        await page.locator('#f-user_id').fill(selfId);
        await page.locator('#f-method_version_id').selectOption({ index: 1 });
        await page.locator('#f-valid_from').fill('2027-01-01');
        await formWith(page, 'f-user_id').locator('button[type=submit]').click();
        await expect(feedback(page)).toContainText('SELF_AUTHORIZATION', { timeout: 20000 });
        step('AT-05', 'self method authorization refused in the form (SELF_AUTHORIZATION)', 'PASS');
      }

      // Self instrument authorization: only INSTRUMENT_OFFICER may grant it, so the self case is run as the instrument officer on their own id.
      await ctx.close();
      const io = await personaContext(browser, 'instoff');
      try {
        const ioSelf = await ownAppUserId(io.ctx);
        await io.page.goto('/ar/trn/inst-auth');
        const inst = io.page.locator('#f-instrument_id option');
        if ((await inst.count()) < 2) {
          step('AT-05', 'self instrument authorization: no instrument available in the form (open)', 'FAIL', 'no instruments in the database');
        } else {
          await io.page.locator('#f-user_id').fill(ioSelf);
          await io.page.locator('#f-instrument_id').selectOption({ index: 1 });
          await io.page.locator('#f-valid_from').fill('2027-01-01');
          await formWith(io.page, 'f-user_id').locator('button[type=submit]').click();
          await expect(feedback(io.page)).toContainText('SELF_AUTHORIZATION', { timeout: 20000 });
          step('AT-05', 'self instrument authorization refused in the form (SELF_AUTHORIZATION)', 'PASS');
        }
        await io.page.screenshot({ path: ev('artifacts/ui-at05-refusals.png') });
      } finally {
        await io.ctx.close();
      }
    } finally {
      await ctx.close().catch(() => {});
    }
  });
});

test.describe('Wave 2: AT-04 instrument and calibration (UI)', () => {
  test('AT-04 UI: a SIMULATED instrument is registered, a FAIL calibration with certificate is recorded, and the register shows it out of service', { tag: ['@AT-04', '@SIMULATED', '@OQ-W2', '@PG-RES-INSTRUMENTS', '@PG-RES-CALIBRATION'] }, async ({ browser }) => {
    test.skip(!MUTATING, MUTATING_SKIP);
    const { ctx, page } = await personaContext(browser, 'instoff');
    const asset = `${RUN}-INST`;
    try {
      await page.goto('/ar/res/instruments');
      const reg = formWith(page, 'f-asset_code');
      await expect(reg).toBeVisible();
      await page.locator('#f-asset_code').fill(asset);
      await page.locator('#f-model').fill('SIMULATED model');
      await reg.locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('تم الحفظ بنجاح', { timeout: 20000 });
      step('AT-04', `instrument ${asset} registered through the form`, 'PASS');

      await page.goto('/ar/res/calibration');
      const value = await page.locator('#cal-inst option').filter({ hasText: asset }).first().getAttribute('value');
      if (!value) throw new Error('registered instrument not in the calibration list');
      await page.locator('#cal-inst').selectOption(value);
      await page.locator('#cal-outcome').selectOption('FAIL');
      await page.locator('#cal-perf').fill(adenLocal(0));
      await page.locator('#cal-due').fill(adenLocal(365));
      await page.locator('#cal-title').fill(`${RUN} SIMULATED calibration certificate`);
      await page.locator('#cal-file').setInputFiles({ name: 'SIMULATED-cert.png', mimeType: 'image/png', buffer: PNG });
      await page.locator('form').filter({ has: page.locator('#cal-file') }).locator('button[type=submit]').click();
      await expect(feedback(page)).toContainText('تم رفع الشهادة وتسجيل المعايرة', { timeout: 30000 });
      step('AT-04', 'FAIL calibration recorded with certificate through the form', 'PASS');

      await page.goto('/ar/res/instruments');
      await expect(page.locator('tr', { hasText: asset })).toContainText('Out_of_Service', { timeout: 20000 }).catch(async () => {
        await expect(page.locator('tr', { hasText: asset })).toContainText('Out_Of_Service', { timeout: 20000 });
      });
      step('AT-04', 'register shows the instrument out of service after the FAIL calibration', 'PASS');
      await page.screenshot({ path: ev('artifacts/ui-at04-out-of-service.png') });
    } finally {
      await ctx.close();
    }
  });
});

test.describe('Wave 2: AT-03 test assignment (UI)', () => {
  test('AT-03 UI: department manager assigns a test to a sample through the form (saved, or refused with the server code)', { tag: ['@AT-03', '@SIMULATED', '@OQ-W2', '@PG-TST-ASSIGN'] }, async ({ browser }) => {
    test.skip(!MUTATING, MUTATING_SKIP);
    const analyst = await personaContext(browser, 'analyst');
    const analystId = await ownAppUserId(analyst.ctx);
    await analyst.ctx.close();

    const { ctx, page } = await personaContext(browser, 'dept');
    try {
      await page.goto('/ar/tst/assign');
      // Only Registered or Assigned samples accept assignments (SAMPLE_NOT_ASSIGNABLE otherwise). Choose a Registered one.
      const sampleOpts = page.locator('#sample option').filter({ hasText: /· Registered$/ });
      if ((await sampleOpts.count()) < 1) {
        // OPEN precondition, not a product failure: the live samples are Received (20) or Assigned (1). Accession to Registered is not run yet.
        test.skip(true, 'OPEN: AT-03 UI needs a Registered sample (SAMPLE_NOT_ASSIGNABLE otherwise). Accession to Registered is not yet run in OQ.');
        return;
      }
      const sampleValue = (await sampleOpts.first().getAttribute('value')) ?? '';
      await page.goto(`/ar/tst/assign?sample=${encodeURIComponent(sampleValue)}`);
      const form = formWith(page, 'f-test_id');
      await expect(form).toBeVisible({ timeout: 20000 });
      const testOpts = await page.locator('#f-test_id option').count();
      await page.locator('#f-test_id').selectOption({ index: testOpts - 1 });
      await page.locator('#f-method_version_id').selectOption({ index: 1 });
      await page.locator('#f-spec_version_id').selectOption({ index: 1 });
      await page.locator('#f-analyst_id').fill(analystId);
      await form.locator('button[type=submit]').click();
      const msg = feedback(page);
      await expect(msg).not.toHaveCount(0, { timeout: 20000 });
      await expect(msg.first()).toBeVisible({ timeout: 20000 });
      const text = (await msg.first().innerText()).trim();
      if (text.includes('تم الحفظ بنجاح')) {
        step('AT-03', 'department manager assigns a test to a sample through the form (saved)', 'PASS');
      } else {
        step('AT-03', 'department manager assigns a test through the form (server refused)', 'FAIL', text.slice(0, 120));
      }
      await page.screenshot({ path: ev('artifacts/ui-at03-assign.png') });
    } finally {
      await ctx.close();
    }
  });
});
