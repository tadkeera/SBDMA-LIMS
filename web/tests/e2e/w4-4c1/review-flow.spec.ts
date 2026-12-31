// Station 4C-1 (DEC-87): review flow by clicks and form submissions (tag SIMULATED-4C1).
// Samples A, B, C come from tools/w4_4c1_fixture.py (fixtures_4c1.json; each run needs a fresh set, precondition In_Testing).
// Every submit waits for its own POST response (status and error code recorded). State is polled, not assumed.
// Passwords are read silently by helpers.ts. Evidence: tests/evidence/w4-4c1/review_flow_4c1.json (no passwords, no tokens).
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { personaContext, passwordFor, evidenceDir, fixturePath, REPO_ROOT, type Persona } from './helpers';

type Step = { step: string; ok: boolean; detail: string };
const steps: Step[] = [];
const log = (step: string, ok: boolean, detail = '') => { steps.push({ step, ok, detail }); };

async function getJson(ctx: BrowserContext, url: string) {
  const r = await ctx.request.get(url, { timeout: 30_000 });
  return { status: r.status(), body: await r.json().catch(() => null) };
}
async function status(ctx: BrowserContext, sampleId: string): Promise<string | undefined> {
  return (await getJson(ctx, `/api/v1/wf4/samples/${sampleId}/review`)).body?.data?.sample?.status;
}
/** Fills the password, clicks the named submit button, and returns the HTTP status and body of that POST. */
async function submit(page: Page, button: string, password: string) {
  await page.waitForURL(/\/rev\/sign\?|\/qlt\/qa-review\?|\/rev\/approval\?/, { timeout: 30_000 }).catch(() => {});
  await page.locator('#f-password').fill(password);
  await expect(page.getByRole('button', { name: button })).toBeEnabled({ timeout: 30_000 });
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/api/v1/wf4/'), { timeout: 60_000 }),
    page.getByRole('button', { name: button }).click(),
  ]);
  return { http: resp.status(), body: await resp.json().catch(() => null) as unknown };
}
const codeOf = (b: unknown) => JSON.stringify(b ?? {});

test('review flow: AT-09 cycle, AT-07 gate, AT-10 amendment (SIMULATED-4C1)', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const fx = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const { A, B, C, unit_id: unit, test_definition_id: td } = fx;
  const sessions: Partial<Record<Persona, Awaited<ReturnType<typeof personaContext>>>> = {};
  const open = async (p: Persona) => (sessions[p] = await personaContext(browser, p));
  try {
    // 1. Results. The analyst records A and B. The technical reviewer records C (own result, for the self-review refusal).
    const an = await open('analyst');
    for (const [name, s] of [['A', A], ['B', B]] as const) {
      const r = await an.ctx.request.post('/api/v1/wf3/results', { data: { run_id: s.run_id, test_definition_id: td, value_numeric: 10.5, unit_id: unit }, timeout: 30_000 });
      log(`analyst records result on ${name}`, r.status() < 300, `HTTP ${r.status()}`);
      expect(r.status(), `result on ${name}`).toBeLessThan(300);
    }
    const tr = await open('tech');
    const rc = await tr.ctx.request.post('/api/v1/wf3/results', { data: { run_id: C.run_id, test_definition_id: td, value_numeric: 10.5, unit_id: unit }, timeout: 30_000 });
    log('technical reviewer records result on C', rc.status() < 300, `HTTP ${rc.status()}`);
    expect(rc.status()).toBeLessThan(300);

    // 2. Request technical review from the inbox (DEPT_MANAGER), clicking the row of each sample. Precondition: In_Testing.
    const dp = await open('dept');
    for (const [name, s] of [['A', A], ['B', B], ['C', C]] as const) {
      const meta = await getJson(dp.ctx, `/api/v1/wf4/samples/${s.sample_id}/review`);
      const no = meta.body?.data?.sample?.sample_no as string;
      expect(no, `sample_no for ${name}`).toBeTruthy();
      expect(meta.body?.data?.sample?.status, `precondition In_Testing for ${name}`).toBe('In_Testing');
      await dp.page.goto('/en/rev/inbox');
      const row = dp.page.locator('tr', { hasText: no });
      const [resp] = await Promise.all([
        dp.page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/api/v1/wf4/'), { timeout: 60_000 }),
        row.getByRole('button', { name: 'Request technical review' }).click(),
      ]);
      expect(resp.status(), `request review ${name}`).toBeLessThan(300);
      await expect.poll(() => status(dp.ctx, s.sample_id), { timeout: 30_000 }).toBe('Under_Technical_Review');
      log(`dept manager requests technical review on ${name} (inbox click)`, true, `HTTP ${resp.status()}, Under_Technical_Review`);
    }

    // 3. Refusals in the UI on C (the reviewer recorded C, so self-review is refused).
    const tp = tr.page;
    const cResult = (await getJson(tr.ctx, `/api/v1/wf4/samples/${C.sample_id}/review`)).body.data.results[0].result_id;
    const signC = `/en/rev/sign?sample=${C.sample_id}&result=${cResult}&type=TECHNICAL&decision=APPROVED_TECH`;
    await tp.goto(signC);
    const wrong = await submit(tp, 'Sign and submit', 'not-the-password-0000');
    log('wrong password refused (REAUTH_REQUIRED)', codeOf(wrong.body).includes('REAUTH_REQUIRED'), `HTTP ${wrong.http}`);
    expect(codeOf(wrong.body)).toContain('REAUTH_REQUIRED');
    await tp.goto(signC);
    const self = await submit(tp, 'Sign and submit', passwordFor('tech'));
    log('self-review refused (SELF_REVIEW_FORBIDDEN)', codeOf(self.body).includes('SELF_REVIEW_FORBIDDEN'), `HTTP ${self.http}`);
    expect(codeOf(self.body)).toContain('SELF_REVIEW_FORBIDDEN');
    await expect(tp.getByText(/SELF_REVIEW_FORBIDDEN/)).toBeVisible({ timeout: 30_000 });

    // 4. Technical approval of A and B through the tech page and the signature page.
    for (const [name, s] of [['A', A], ['B', B]] as const) {
      const rid = (await getJson(tr.ctx, `/api/v1/wf4/samples/${s.sample_id}/review`)).body.data.results[0].result_id;
      await tp.goto(`/en/rev/tech?sample=${s.sample_id}`);
      await tp.getByRole('link', { name: 'Approve (technical)' }).first().click();
      await tp.waitForURL(/\/rev\/sign\?/, { timeout: 30_000 });
      const ok = await submit(tp, 'Sign and submit', passwordFor('tech'));
      expect(ok.http, `technical approval ${name}`).toBeLessThan(300);
      await expect.poll(() => status(tr.ctx, s.sample_id), { timeout: 30_000 }).toBe('Under_QA_Review');
      log(`technical approval on ${name}`, true, `HTTP ${ok.http}, Under_QA_Review`);
      if (name === 'A') {
        await tp.goto(`/en/rev/sign?sample=${s.sample_id}&result=${rid}&type=TECHNICAL&decision=APPROVED_TECH`);
        const sod = await submit(tp, 'Sign and submit', passwordFor('tech'));
        log('second technical review by the same reviewer refused (SOD_PRIOR_REVIEWER)', codeOf(sod.body).includes('SOD_PRIOR_REVIEWER'), `HTTP ${sod.http}`);
        expect(codeOf(sod.body)).toContain('SOD_PRIOR_REVIEWER');
      }
    }

    // 5. QA approval on A and B (QA_OFFICER, /qlt/qa-review).
    const qp = await open('qa');
    for (const [name, s] of [['A', A], ['B', B]] as const) {
      await qp.page.goto(`/en/qlt/qa-review?sample=${s.sample_id}`);
      await qp.page.getByRole('link', { name: 'Approve (QA)' }).first().click();
      const ok = await submit(qp.page, 'Sign and submit', passwordFor('qa'));
      expect(ok.http, `QA approval ${name}`).toBeLessThan(300);
      // 0040: a QA approval records a QA review row and keeps the sample in Under_QA_Review (only the final step moves it on).
      await expect.poll(async () => {
        const d = (await getJson(qp.ctx, `/api/v1/wf4/samples/${s.sample_id}/review`)).body?.data;
        return ((d?.reviews ?? []) as { review_type: string; decision: string }[]).some((x) => x.review_type === 'QA' && x.decision === 'APPROVED_QA');
      }, { timeout: 30_000 }).toBe(true);
      const st = await status(qp.ctx, s.sample_id);
      log(`QA approval on ${name}`, st === 'Under_QA_Review', `HTTP ${ok.http}, QA review row APPROVED_QA, status ${st}`);
      expect(st).toBe('Under_QA_Review');
    }

    // 6. AT-07: open an OOS case on B (fixture helper). Approval must be blocked in the UI and refused by the server.
    const bResult = (await getJson(qp.ctx, `/api/v1/wf4/samples/${B.sample_id}/review`)).body.data.results[0].result_id;
    execFileSync('python3', ['tools/w4_4c1_fixture.py', 'oos', B.sample_id, bResult, 'Under_QA_Review'], { cwd: REPO_ROOT, stdio: 'pipe', timeout: 180_000 });
    const ap = await open('approver');
    await ap.page.goto(`/en/rev/approval?sample=${B.sample_id}`);
    await expect(ap.page.getByText('Approval is blocked', { exact: false })).toBeVisible({ timeout: 30_000 });
    await expect(ap.page.getByRole('link', { name: 'Approve (final)' })).toHaveCount(0);
    log('AT-07: approval page blocks final approval while OOS is open', true, 'banner shown, no approve link');
    await ap.page.goto(`/en/rev/sign?sample=${B.sample_id}&result=${bResult}&type=FINAL&decision=APPROVED_FINAL`);
    const oos = await submit(ap.page, 'Sign and submit', passwordFor('approver'));
    log('AT-07: server refuses final approval while OOS is open (OOS_OPEN)', codeOf(oos.body).includes('OOS_OPEN'), `HTTP ${oos.http}`);
    expect(codeOf(oos.body)).toContain('OOS_OPEN');

    // 7. Final approval of A: wrong password first (refused), then the correct one.
    const aResult = (await getJson(ap.ctx, `/api/v1/wf4/samples/${A.sample_id}/review`)).body.data.results[0].result_id;
    await ap.page.goto(`/en/rev/sign?sample=${A.sample_id}&result=${aResult}&type=FINAL&decision=APPROVED_FINAL`);
    const badFinal = await submit(ap.page, 'Sign and submit', 'not-the-password-0000');
    log('final approval with wrong password refused (REAUTH_REQUIRED)', codeOf(badFinal.body).includes('REAUTH_REQUIRED'), `HTTP ${badFinal.http}`);
    expect(codeOf(badFinal.body)).toContain('REAUTH_REQUIRED');
    await ap.page.goto(`/en/rev/sign?sample=${A.sample_id}&result=${aResult}&type=FINAL&decision=APPROVED_FINAL`);
    const finOk = await submit(ap.page, 'Sign and submit', passwordFor('approver'));
    expect(finOk.http).toBeLessThan(300);
    await expect.poll(() => status(ap.ctx, A.sample_id), { timeout: 30_000 }).toBe('Approved');
    log('final approval of A; sample status', true, `HTTP ${finOk.http}, Approved`);

    // 8. AT-10: QA_OFFICER amends the approved result. A reason under 15 characters is refused; a valid reason creates version 2.
    await qp.page.goto(`/en/qlt/qa-review?sample=${A.sample_id}`);
    await expect(qp.page.getByText('Locked (approved)').first()).toBeVisible({ timeout: 30_000 });
    log('AT-10: approved result shown as locked', true, 'badge shown');
    const amendUrl = (u: string) => u.includes('/amend');
    const amendPost = (short: boolean) => async () => {
      if (short) await qp.page.locator('#f-reason').fill('too short');
      else await qp.page.locator('#f-reason').fill('Recalculated after the instrument check, value 11');
      await qp.page.locator('#f-value_numeric').fill('11');
      await qp.page.locator('#f-password').fill(passwordFor('qa'));
      const [resp] = await Promise.all([
        qp.page.waitForResponse((r) => r.request().method() === 'POST' && amendUrl(r.url()), { timeout: 60_000 }),
        qp.page.getByRole('button', { name: 'Amend and sign' }).click(),
      ]);
      return { http: resp.status(), body: await resp.json().catch(() => null) as unknown };
    };
    const short = await amendPost(true)();
    log('AT-10: reason under 15 characters refused', codeOf(short.body).includes('REASON'), `HTTP ${short.http}`);
    expect(short.http).toBeGreaterThanOrEqual(400);
    const valid = await amendPost(false)();
    log('AT-10: amendment accepted', valid.http < 300, `HTTP ${valid.http}`);
    expect(valid.http).toBeLessThan(300);
    await expect.poll(async () => {
      const d = (await getJson(qp.ctx, `/api/v1/wf4/samples/${A.sample_id}/review`)).body?.data;
      return Math.max(0, ...((d?.results ?? []) as { version_no: number }[]).map((x) => x.version_no));
    }, { timeout: 30_000 }).toBe(2);
    const d = (await getJson(qp.ctx, `/api/v1/wf4/samples/${A.sample_id}/review`)).body.data;
    const versions = [...new Set((d.history as { version_no: number }[]).map((h) => h.version_no))].sort();
    log('AT-10: latest result is version 2 and version 1 is kept', versions.join(',') === '1,2', `history versions ${versions.join(',')}`);
    expect(versions).toEqual([1, 2]);
    log('AT-10: sample status after amendment (observed)', true, `status ${d.sample.status}`);
  } finally {
    const counts = Object.fromEntries(Object.entries(sessions).map(([k, v]) => [k, v!.restHits.length]));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    log('zero /rest/v1/ requests from the browser during the flow', total === 0, JSON.stringify(counts));
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(`${evidenceDir}/review_flow_4c1.json`, JSON.stringify({ tag: fx.tag ?? null, steps }, null, 2));
    for (const v of Object.values(sessions)) await v!.ctx.close();
  }
});
