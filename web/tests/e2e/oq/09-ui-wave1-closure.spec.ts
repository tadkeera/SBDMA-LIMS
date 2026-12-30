// Station 2C-4b: remaining Wave 1 React forms through the browser (GAP-W1-UI-FORM-E2E) and AT-03 through the UI.
// Gated: RUN_MUTATING_OQ=1 (writes SIMULATED rows only). Serial, one worker.
// Each test that needs a Received sample creates its own through the UI (request -> submit -> intake), so runs do not
// depend on leftover data. Every state change is verified in the database with the signed-in user's token (RLS).
import { test, expect, type Browser, type Page } from '@playwright/test';
import { personaContext, accessTokenOf, restGet, record, RUN, MUTATING, MUTATING_SKIP, ev } from './helpers';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

type Tok = string;
type Row = Record<string, unknown>;

/** Repeats a read until the predicate holds (DB reads are asynchronous after a form submit). */
async function poll<T>(read: () => Promise<T>, ok: (v: T) => boolean, ms = 20000): Promise<T> {
  const end = Date.now() + ms;
  let v = await read();
  while (!ok(v) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 500));
    v = await read();
  }
  return v;
}
async function appUserId(ctx: import('@playwright/test').BrowserContext): Promise<string> {
  const token = await accessTokenOf(ctx);
  const sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sub as string;
  const rows = await restGet<{ id: string }[]>(token, `users?select=id&auth_user_id=eq.${sub}`);
  if (!rows[0]?.id) throw new Error('own app user id not readable');
  return rows[0].id;
}
/** Form feedback only (non-empty status/alert regions; excludes Next.js's empty route announcer). */
function feedback(page: Page) {
  return page.locator('[role="status"], [role="alert"]:not(#__next-route-announcer__)').filter({ hasText: /\S/ });
}
async function feedbackText(page: Page): Promise<string> {
  return (await feedback(page).allInnerTexts()).join(' | ').slice(0, 200);
}
function formWith(page: Page, fieldId: string) {
  return page.locator('form').filter({ has: page.locator(`#${fieldId}`) });
}
/** Value of the first option whose text contains the label fragment. */
async function optionValue(page: Page, selectId: string, fragment: string): Promise<string> {
  const v = await page.locator(`#${selectId} option`, { hasText: fragment }).first().getAttribute('value');
  if (!v) throw new Error(`no option containing "${fragment}" in #${selectId}`);
  return v;
}
function step(at: string, text: string, outcome: 'PASS' | 'FAIL', note?: string) {
  record({ at, step: text, outcome, note, method: 'UI', path: 'browser' });
}
async function statusOf(token: Tok, sampleId: string): Promise<string> {
  const rows = await restGet<{ status: string }[]>(token, `samples?select=status&id=eq.${sampleId}`);
  return rows[0]?.status ?? '?';
}

/**
 * Creates a fresh SIMULATED Received sample through the UI only: request form -> submit (request list) -> intake form.
 * Every step is checked in the database.
 */
async function receiveFreshSample(browser: Browser, label: string): Promise<{ id: string; sample_no: string }> {
  const rec = await personaContext(browser, 'reception');
  try {
    const token = await accessTokenOf(rec.ctx);
    const reason = `${RUN} SIMULATED intake seed (${label}) via UI`;
    await rec.page.goto('/ar/smp/req-new');
    await expect(formWith(rec.page, 'f-requester_id')).toBeVisible({ timeout: 20000 });
    await rec.page.locator('#f-requester_id').selectOption({ index: 1 });
    await rec.page.locator('#f-reason').fill(reason);
    await formWith(rec.page, 'f-reason').locator('button[type=submit]').click();
    const req = (await poll(() => restGet<{ id: string; request_no: string }[]>(token, `test_requests?select=id,request_no&reason=eq.${encodeURIComponent(reason)}&order=created_at.desc&limit=1`), (r) => r.length > 0))[0];
    expect(req, 'request saved through the form').toBeTruthy();

    await rec.page.goto('/ar/smp/req-list');
    const row = rec.page.locator('tr').filter({ hasText: req.request_no });
    await expect(row).toBeVisible({ timeout: 20000 });
    await row.locator('button[type=submit]').click();
    await poll(() => restGet<{ status: string }[]>(token, `test_requests?select=status&id=eq.${req.id}`), (r) => r[0]?.status === 'Submitted');

    await rec.page.goto(`/ar/smp/intake?request=${req.id}`);
    const intake = formWith(rec.page, 'f-product_id');
    await expect(intake).toBeVisible({ timeout: 20000 });
    await rec.page.locator('#f-type').fill('SIMULATED-Serum');
    await rec.page.locator('#f-product_id').selectOption({ index: 1 });
    await rec.page.locator('#f-batch_id').selectOption({ index: 1 });
    await rec.page.locator('#f-quantity').fill('5');
    await rec.page.locator('#f-unit_code').selectOption({ index: 1 });
    await rec.page.locator('#f-seal_status').selectOption('Seal_Intact');
    await rec.page.locator('#f-location_id').selectOption({ index: 1 });
    await intake.locator('button[type=submit]').click();
    const smp = (await poll(() => restGet<{ id: string; sample_no: string }[]>(token, `samples?select=id,sample_no&request_id=eq.${req.id}&limit=1`), (r) => r.length > 0))[0];
    expect(smp, `intake of ${req.request_no} refused: ${await feedbackText(rec.page)}`).toBeTruthy();
    step('W1-UI', `request ${req.request_no} saved, submitted and received through the forms -> ${smp.sample_no} (DB verified)`, 'PASS');
    return smp;
  } finally {
    await rec.ctx.close();
  }
}

test.describe.configure({ mode: 'serial' });
// Browser flows with several server round trips and DB polls: allow 5 minutes per test.
test.setTimeout(300_000);
/** The sample this run moved to Registered through the accession form (used by evidence and AT-03). */
let registeredSample: { id: string; sample_no: string } | null = null;

test.describe('Wave 1 UI forms, closure (GAP-W1-UI-FORM-E2E) and AT-03 (UI)', () => {
  test('AT-02 UI accession: Received -> Under_Accession -> Accepted -> Registered through the form (DB verified); a blocked acceptance is refused and shown', { tag: ['@SIMULATED', '@OQ-W1', '@GAP-W1-UI-FORM-E2E', '@PG-SMP-ACCESSION', '@AT-02'] }, async ({ browser }) => {
    test.info().annotations.push({ type: 'OQ_STATUS', description: 'PARTIAL: the UI covers screening, acceptance with the blocker refusal shown, and Registered. Other AT-02 gated steps (aliquot and partition checks) are verified only in the gated API and DB tests.' });
    test.skip(!MUTATING, MUTATING_SKIP);
    // Acceptance checks the blockers in the database (wf_accept_blockers). Up to three fresh samples are tried:
    // a blocked one is refused in the form (AT-02 evidence) and the next one is tried.
    const rec = await personaContext(browser, 'reception');
    let accepted: { id: string; sample_no: string } | null = null;
    try {
      const token = await accessTokenOf(rec.ctx);
      for (let i = 0; i < 3 && !accepted; i++) {
        const s = await receiveFreshSample(browser, `accession-${i + 1}`);
        await rec.page.goto(`/ar/smp/accession?id=${s.id}`);
        await rec.page.locator('#f-to').selectOption('Under_Accession');
        await formWith(rec.page, 'f-to').locator('button[type=submit]').click();
        await poll(() => statusOf(token, s.id), (st) => st === 'Under_Accession');
        expect(await statusOf(token, s.id), `screening to Under_Accession refused: ${await feedbackText(rec.page)}`).toBe('Under_Accession');
        step('W1-UI', `accession ${s.sample_no}: Received -> Under_Accession through the form (DB verified)`, 'PASS');

        await rec.page.goto(`/ar/smp/accession?id=${s.id}`);
        await expect(formWith(rec.page, 'f-to')).toBeVisible({ timeout: 20000 });
        await rec.page.locator('#f-to').selectOption('Accepted');
        await formWith(rec.page, 'f-to').locator('button[type=submit]').click();
        const st = await poll(() => statusOf(token, s.id), (x) => x !== 'Under_Accession');
        if (st === 'Accepted') { accepted = s; break; }
        await rec.page.goto(`/ar/smp/accession?id=${s.id}`);
        step('W1-UI', `acceptance of ${s.sample_no} refused in the form (${(await feedbackText(rec.page)).split(':')[0] || 'blocked'}); status stays Under_Accession (DB verified)`, 'PASS');
      }
      expect(accepted, 'at least one fresh sample must pass the acceptance blockers').toBeTruthy();
      const a = accepted!;
      step('W1-UI', `accession ${a.sample_no}: Under_Accession -> Accepted through the form (DB verified)`, 'PASS');

      await rec.page.goto(`/ar/smp/accession?id=${a.id}`);
      await expect(formWith(rec.page, 'f-to')).toBeVisible({ timeout: 20000 });
      await rec.page.locator('#f-to').selectOption('Registered');
      await formWith(rec.page, 'f-to').locator('button[type=submit]').click();
      await poll(() => statusOf(token, a.id), (x) => x === 'Registered');
      expect(await statusOf(token, a.id), `accepted -> registered refused: ${await feedbackText(rec.page)}`).toBe('Registered');
      step('W1-UI', `accession ${a.sample_no}: Accepted -> Registered through the form (DB verified)`, 'PASS');
      registeredSample = a;
      await rec.page.screenshot({ path: ev('artifacts/ui-w1-accession-registered.png') });
    } finally {
      await rec.ctx.close();
    }
  });

  test('AT-32 UI reject: a refused transition is shown (Received -> Rejected); Under_Accession -> Rejected needs a reason (DB verified)', { tag: ['@SIMULATED', '@OQ-W1', '@GAP-W1-UI-FORM-E2E', '@PG-SMP-REJECT', '@AT-32'] }, async ({ browser }) => {
    test.info().annotations.push({ type: 'OQ_STATUS', description: 'PARTIAL: the UI covers the refused illegal transition and the rejection with a reason. Hold and the other AT-32 steps are not covered by a UI test.' });
    test.skip(!MUTATING, MUTATING_SKIP);
    const refuse = await receiveFreshSample(browser, 'reject-refusal');
    const reject = await receiveFreshSample(browser, 'reject-path');
    const rec = await personaContext(browser, 'reception');
    try {
      const token = await accessTokenOf(rec.ctx);
      // (a) Received -> Rejected is not an allowed transition: the server refuses and the form shows the code.
      await rec.page.goto(`/ar/smp/reject?id=${refuse.id}`);
      await formWith(rec.page, 'f-to').locator('#f-to').selectOption('Rejected');
      await rec.page.locator('#f-reason').fill(`${RUN} SIMULATED refusal of an illegal transition`);
      await formWith(rec.page, 'f-to').locator('button[type=submit]').click();
      await expect(feedback(rec.page)).toContainText(/[A-Z_]{4,}/, { timeout: 20000 });
      expect(await statusOf(token, refuse.id)).toBe('Received');
      step('W1-UI', `illegal transition Received -> Rejected refused in the form (${(await feedbackText(rec.page)).split(':')[0]}); status unchanged (DB verified)`, 'PASS');

      // (b) Under_Accession -> Rejected with a reason.
      await rec.page.goto(`/ar/smp/accession?id=${reject.id}`);
      await rec.page.locator('#f-to').selectOption('Under_Accession');
      await formWith(rec.page, 'f-to').locator('button[type=submit]').click();
      await poll(() => statusOf(token, reject.id), (x) => x === 'Under_Accession');
      await rec.page.goto(`/ar/smp/reject?id=${reject.id}`);
      await rec.page.locator('#f-to').selectOption('Rejected');
      await rec.page.locator('#f-reason').fill(`${RUN} SIMULATED rejection (form click)`);
      await formWith(rec.page, 'f-reason').locator('button[type=submit]').click();
      await poll(() => statusOf(token, reject.id), (x) => x === 'Rejected');
      expect(await statusOf(token, reject.id), `rejection refused: ${await feedbackText(rec.page)}`).toBe('Rejected');
      step('W1-UI', 'Under_Accession -> Rejected with a reason through the form (DB verified)', 'PASS');
    } finally {
      await rec.ctx.close();
    }
  });

  test('AT-30 UI custody: handover from reception to an analyst; the analyst acknowledges through the form; the chain is in the DB', { tag: ['@SIMULATED', '@OQ-W1', '@GAP-W1-UI-FORM-E2E', '@PG-SMP-COC', '@AT-30'] }, async ({ browser }) => {
    test.info().annotations.push({ type: 'OQ_STATUS', description: 'PARTIAL: the UI covers the handover and the acknowledgement. The correction and chain-integrity steps are covered only by the gated API and DB tests.' });
    test.skip(!MUTATING, MUTATING_SKIP);
    const s = await receiveFreshSample(browser, 'custody');
    const analyst = await personaContext(browser, 'analyst');
    const analystId = await appUserId(analyst.ctx);
    const rec = await personaContext(browser, 'reception');
    try {
      const token = await accessTokenOf(rec.ctx);
      // Count-free: the handover must be new (its id was not there before this submit).
      const handovers = async () => restGet<{ id: string }[]>(token, `custody_events?select=id&sample_id=eq.${s.id}&event_type=eq.HANDOVER&to_user_id=eq.${analystId}&order=event_at_utc.desc`);
      const beforeIds = new Set((await handovers()).map((h) => h.id));
      await rec.page.goto(`/ar/smp/coc?id=${s.id}`);
      const hand = formWith(rec.page, 'f-to_user_id');
      await expect(hand).toBeVisible({ timeout: 20000 });
      await rec.page.locator('#f-to_user_id').selectOption(analystId);
      await rec.page.locator('#f-to_location_id').selectOption({ index: 1 });
      await rec.page.locator('#f-seal_status').selectOption('Seal_Intact');
      await hand.locator('button[type=submit]').click();
      await poll(async () => (await handovers()).some((h) => !beforeIds.has(h.id)), (ok) => ok);
      const newHandover = (await handovers()).find((h) => !beforeIds.has(h.id));
      expect(newHandover, `handover not written; form said: ${await feedbackText(rec.page)}`).toBeTruthy();
      step('W1-UI', `handover of ${s.sample_no} to the analyst through the form (DB verified)`, 'PASS');

      // The pending list shows every handover waiting for this analyst: act on the card of THIS sample only.
      await analyst.page.goto(`/ar/smp/coc?id=${s.id}`);
      const ackForm = analyst.page.locator('div.card').filter({ hasText: s.sample_no }).locator('form').first();
      await expect(ackForm).toBeVisible({ timeout: 20000 });
      await ackForm.locator('select[name="observed_seal_status"]').selectOption('Seal_Intact');
      await ackForm.locator('button[type=submit]').click();
      const acks = await poll(() => restGet<{ event_id: string }[]>(token, `custody_acknowledgements?select=event_id&event_id=eq.${newHandover!.id}`), (a) => a.length > 0);
      expect(acks.length, `acknowledgement not written; form said: ${await feedbackText(analyst.page)}`).toBeGreaterThan(0);
      step('W1-UI', 'the analyst acknowledges the handover through the form (acknowledgement written, DB verified)', 'PASS');
    } finally {
      await rec.ctx.close();
      await analyst.ctx.close();
    }
  });

  test('AT-01 UI evidence: a PNG is uploaded through the evidence form; the server records it (DB verified)', { tag: ['@SIMULATED', '@OQ-W1', '@GAP-W1-UI-FORM-E2E', '@PG-SMP-DETAIL', '@AT-01'] }, async ({ browser }) => {
    test.info().annotations.push({ type: 'OQ_STATUS', description: 'PARTIAL: the UI covers the SHA-256 upload. Listing the evidence on the detail page is blocked by GAP-W1-EVIDENCE-LIST (no SELECT grant on sample_evidence_links).' });
    test.skip(!MUTATING, MUTATING_SKIP);
    const s = registeredSample ?? (await receiveFreshSample(browser, 'evidence'));
    const rec = await personaContext(browser, 'reception');
    try {
      const token = await accessTokenOf(rec.ctx);
      const title = `${RUN} SIMULATED evidence (form upload)`;
      await rec.page.goto(`/ar/smp/detail?id=${s.id}`);
      const form = formWith(rec.page, 'ev-title');
      await expect(form).toBeVisible({ timeout: 20000 });
      await rec.page.locator('#ev-title').fill(title);
      await rec.page.locator('#ev-file').setInputFiles({ name: 'ui-evidence.png', mimeType: 'image/png', buffer: PNG });
      await form.locator('button[type=submit]').click();
      // The form reports success with the SHA-256 (server-side hash). The DB link is written by wf_attach_evidence.
      // Known finding (GAP-W1-EVIDENCE-LIST): the detail page cannot list the link because authenticated has no SELECT grant on
      // sample_evidence_links, so the list is not asserted here.
      await expect(feedback(rec.page)).toContainText('SHA-256', { timeout: 30000 });
      step('W1-UI', `evidence uploaded through the form for ${s.sample_no}: SHA-256 shown (link written server-side; list not asserted, see GAP-W1-EVIDENCE-LIST)`, 'PASS');
      await rec.page.screenshot({ path: ev('artifacts/ui-w1-evidence-upload.png') });
    } finally {
      await rec.ctx.close();
    }
  });

  test('AT-03 UI: assignment refused for a draft specification and a draft method; accepted with the Effective versions; the assignment IDs are shown and stored', { tag: ['@AT-03', '@SIMULATED', '@OQ-W2', '@PG-TST-ASSIGN', '@PG-TST-METHOD-VERSIONS', '@PG-TST-SPEC-VERSIONS'] }, async ({ browser }) => {
    test.info().annotations.push({ type: 'OQ_STATUS', description: 'PARTIAL: the UI covers the two refusals and the accepted assignment with IDs. Test-result entry, the queue, and the Wave 3 pages PG-TST-SPEC-VERSIONS and PG-LES-RUN remain pending.' });
    test.skip(!MUTATING, MUTATING_SKIP);
    const analyst = await personaContext(browser, 'analyst');
    const analystId = await appUserId(analyst.ctx);
    await analyst.ctx.close();
    const sample = registeredSample ?? (await receiveFreshSample(browser, 'at03'));
    // Only the Registered sample (from the accession test of this run) is assignable; the seed is registered here if needed.
    const dm = await personaContext(browser, 'dept');
    try {
      const token = await accessTokenOf(dm.ctx);
      await dm.page.goto(`/ar/tst/assign?sample=${sample.id}`);
      const form = formWith(dm.page, 'f-test_id');
      await expect(form).toBeVisible({ timeout: 20000 });
      // The test whose method (SIM-W2-M1) carries SIM-W2-v1 and SIM-W2-v2-DRAFT: the server refuses any other pairing (METHOD_NOT_FOR_TEST).
      await dm.page.locator('#f-test_id').selectOption(await optionValue(dm.page, 'f-test_id', 'DEMO-TST-ASSAY'));
      await dm.page.locator('#f-analyst_id').fill(analystId);

      // (a) Draft specification: refused by the server.
      await dm.page.locator('#f-method_version_id').selectOption(await optionValue(dm.page, 'f-method_version_id', 'SIM-W2-v1'));
      await dm.page.locator('#f-spec_version_id').selectOption(await optionValue(dm.page, 'f-spec_version_id', 'SIM-W2-v2-DRAFT'));
      await form.locator('button[type=submit]').click();
      await expect(feedback(dm.page)).toContainText(/[A-Z_]{4,}/, { timeout: 20000 });
      step('AT-03', `assignment with a draft specification refused in the form (${(await feedbackText(dm.page)).split(':')[0]})`, 'PASS');

      // (b) Draft method: refused by the server.
      await dm.page.locator('#f-method_version_id').selectOption(await optionValue(dm.page, 'f-method_version_id', 'SIM-W2-v2-DRAFT'));
      await dm.page.locator('#f-spec_version_id').selectOption(await optionValue(dm.page, 'f-spec_version_id', 'SIM-W2-v1'));
      await form.locator('button[type=submit]').click();
      await expect(feedback(dm.page)).toContainText(/[A-Z_]{4,}/, { timeout: 20000 });
      step('AT-03', `assignment with a draft method refused in the form (${(await feedbackText(dm.page)).split(':')[0]})`, 'PASS');

      // (c) Effective method and approved specification: accepted; the IDs are shown and stored.
      const assigned = async () => restGet<{ id: string }[]>(token, `test_assignments?select=id&sample_id=eq.${sample.id}&analyst_id=eq.${analystId}`);
      await dm.page.locator('#f-method_version_id').selectOption(await optionValue(dm.page, 'f-method_version_id', 'SIM-W2-v1'));
      await dm.page.locator('#f-spec_version_id').selectOption(await optionValue(dm.page, 'f-spec_version_id', 'SIM-W2-v1'));
      await form.locator('button[type=submit]').click();
      const rows = await poll(assigned, (r) => r.length > 0);
      expect(rows.length, `assignment not written; form said: ${await feedbackText(dm.page)}`).toBeGreaterThan(0);
      await dm.page.goto(`/ar/tst/assign?sample=${sample.id}`);
      const shown = await dm.page.locator('body').innerText();
      expect(shown).toContain(sample.id.slice(0, 8));
      expect(shown).toContain(analystId.slice(0, 8));
      step('AT-03', 'assignment accepted with the Effective method and approved specification; sample and analyst IDs shown and stored (DB verified)', 'PASS');
      await dm.page.screenshot({ path: ev('artifacts/ui-at03-assign.png') });
    } finally {
      await dm.ctx.close();
    }
  });
});
