// Station 4C-2 (DEC-88): CoA flow by clicks and form submissions (tag SIMULATED-4C2).
// Setup (not the subject of the M12 screens): samples are taken to Approved through the same wf3/wf4 POST routes the
// 4C-1 review flow uses, each with its own password re-entry. A is the clean sample; B gets an open OOS case.
// Every submit waits for its own POST response (status and error code recorded). The verification key is held in memory
// only and is never written to evidence, logs or the console. Evidence: tests/evidence/w4-4c2/coa_flow_4c2.json.
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { personaContext, anonymousContext, passwordFor, evidenceDir, REPO_ROOT, type Persona } from './helpers';

type Step = { step: string; ok: boolean; detail: string };
const steps: Step[] = [];
const log = (step: string, ok: boolean, detail = '') => { steps.push({ step, ok, detail }); };

const PUBLIC_FIELDS = ['status', 'certificate_no', 'version_no', 'issued_at', 'revoked_at', 'content_hash_prefix', 'verified_at'];

async function reviewOf(ctx: BrowserContext, sampleId: string) {
  const r = await ctx.request.get(`/api/v1/wf4/samples/${sampleId}/review`, { timeout: 30_000 });
  return (await r.json().catch(() => null))?.data;
}
async function decide(ctx: BrowserContext, resultId: string, reviewType: string, decision: string, meaning: string, who: Persona) {
  const r = await ctx.request.post(`/api/v1/wf4/results/${resultId}/review`, {
    data: { review_type: reviewType, decision, meaning, password: passwordFor(who) }, timeout: 60_000,
  });
  return { status: r.status(), body: await r.json().catch(() => null) as { error?: { code?: string } } | null };
}
/** Waits for the POST response of the next submit on the page. */
const postTo = (page: Page, part: string) => page.waitForResponse(
  (r) => r.request().method() === 'POST' && r.url().includes(part), { timeout: 60_000 });
const alertWith = (page: Page, text: RegExp) => page.locator('[role="alert"]').filter({ hasText: text });

test('CoA flow: AT-07 M12 gate, AT-11 issue and revoke, AT-12 public verify (SIMULATED-4C2)', async ({ browser }) => {
  test.setTimeout(1_500_000);
  const tag = 'SIMULATED-4C2-' + new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const fx = JSON.parse(execFileSync('python3', ['tools/w4_4c1_fixture.py', 'create', tag],
    { cwd: REPO_ROOT, timeout: 180_000, encoding: 'utf8', env: process.env }));
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(`${evidenceDir}/fixtures_4c2.json`, JSON.stringify({ tag, ...fx }, null, 1));
  const { A, B, unit_id: unit, test_definition_id: td } = fx;
  const sessions: Partial<Record<Persona, Awaited<ReturnType<typeof personaContext>>>> = {};
  const open = async (p: Persona) => (sessions[p] = await personaContext(browser, p));
  const extra: BrowserContext[] = [];
  try {
    // ---- Setup: results, technical review request, approvals to Approved (A and B) ----
    const an = await open('analyst'); const dp = await open('dept'); const tp = await open('tech');
    const qp = await open('qa'); const ap = await open('approver');
    for (const [name, s] of [['A', A], ['B', B]] as const) {
      const r = await an.ctx.request.post('/api/v1/wf3/results', { data: { run_id: s.run_id, test_definition_id: td, value_numeric: 10.5, unit_id: unit }, timeout: 30_000 });
      expect(r.status(), `result on ${name}`).toBeLessThan(300);
      const q = await dp.ctx.request.post(`/api/v1/wf4/samples/${s.sample_id}/technical-review`, { data: {}, timeout: 30_000 });
      expect(q.status(), `technical review request ${name}`).toBeLessThan(300);
      const rv = await reviewOf(dp.ctx, s.sample_id);
      const resultId: string = rv.results[0].result_id;
      s.result_id = resultId;
      const t = await decide(tp.ctx, resultId, 'TECHNICAL', 'APPROVED_TECH', 'Technical Review', 'tech');
      const qa = await decide(qp.ctx, resultId, 'QA', 'APPROVED_QA', 'Quality Approval', 'qa');
      const f = await decide(ap.ctx, resultId, 'FINAL', 'APPROVED_FINAL', 'Final Approval', 'approver');
      const st = (await reviewOf(ap.ctx, s.sample_id))?.sample?.status;
      log(`setup: sample ${name} to Approved (analyst result, technical request, three approvals)`, st === 'Approved',
        `HTTP ${r.status()}/${q.status()}/${t.status}/${qa.status}/${f.status}, status ${st}`);
      expect(st, `sample ${name} Approved`).toBe('Approved');
    }
    // OOS case open on B (fixture helper, DEC-09 kept). Sample A stays clean.
    execFileSync('python3', ['tools/w4_4c1_fixture.py', 'oos', B.sample_id, B.result_id, 'Approved'],
      { cwd: REPO_ROOT, timeout: 180_000, stdio: 'pipe', env: process.env });
    log('setup: open OOS case on sample B (fixture)', true, 'Approved sample with one open OOS case');

    const noA: string = (await reviewOf(ap.ctx, A.sample_id)).sample.sample_no;
    const noB: string = (await reviewOf(ap.ctx, B.sample_id)).sample.sample_no;

    // ---- AT-07 (M12 part): issue refused while an OOS case is open ----
    await ap.page.goto('/en/coa/builder');
    await ap.page.locator('#f-sample').selectOption({ label: noB });
    await ap.page.locator('#f-password').fill(passwordFor('approver'));
    let [resp] = await Promise.all([postTo(ap.page, '/api/v1/wf4/coa'), ap.page.getByRole('button', { name: 'Issue CoA' }).click()]);
    let body = await resp.json().catch(() => null) as { error?: { code?: string } } | null;
    await expect(alertWith(ap.page, /OOS/)).toBeVisible({ timeout: 30_000 });
    await expect(ap.page.locator('#coa-no')).toHaveCount(0);
    log('AT-07 M12: issue refused on sample B while an OOS case is open (UI and server)', body?.error?.code === 'OOS_OPEN',
      `HTTP ${resp.status()}, code ${body?.error?.code ?? '-'}`);
    expect(body?.error?.code).toBe('OOS_OPEN');

    // ---- AT-11: refused without a password (REAUTH_REQUIRED) ----
    await ap.page.locator('#f-sample').selectOption({ label: noA });
    [resp] = await Promise.all([postTo(ap.page, '/api/v1/wf4/coa'), ap.page.getByRole('button', { name: 'Issue CoA' }).click()]);
    body = await resp.json().catch(() => null) as { error?: { code?: string } } | null;
    await expect(alertWith(ap.page, /Re-enter your password/)).toBeVisible({ timeout: 30_000 });
    log('AT-11: issue refused without a password (REAUTH_REQUIRED)', body?.error?.code === 'REAUTH_REQUIRED', `HTTP ${resp.status()}, code ${body?.error?.code ?? '-'}`);
    expect(body?.error?.code).toBe('REAUTH_REQUIRED');

    // ---- AT-11: issue on the approved sample A with password re-entry ----
    await ap.page.locator('#f-password').fill(passwordFor('approver'));
    [resp] = await Promise.all([postTo(ap.page, '/api/v1/wf4/coa'), ap.page.getByRole('button', { name: 'Issue CoA' }).click()]);
    const issued = await resp.json().catch(() => null) as { data?: { certificate_id: string; version_id: string; certificate_no: string; content_hash: string; verification_token: string } } | null;
    await expect(ap.page.locator('#coa-no')).toBeVisible({ timeout: 30_000 });
    const certNo = (await ap.page.locator('#coa-no').innerText()).trim();
    const hash = (await ap.page.locator('#coa-hash').innerText()).trim();
    const token = (await ap.page.locator('#coa-key').innerText()).trim();          // memory only
    const certId = issued?.data?.certificate_id as string;
    const issueOk = resp.status() === 201 && /^CoA-\d{4}-\d{6}$/.test(certNo) && /^[0-9a-f]{64}$/.test(hash) && token.length >= 32;
    log('AT-11: issue on approved sample A shows CoA number, SHA-256 (64 hex) and the one-time key', issueOk,
      `HTTP ${resp.status()}, certificate ${certNo}, SHA-256 length ${hash.length}, key shown once (not recorded)`);
    expect(issueOk).toBe(true);
    expect(issued?.data?.content_hash).toBe(hash);

    // PDF with the key: a valid PDF (signature bytes only, the key is not printed)
    const pdfHref = await ap.page.locator('a', { hasText: /Download the certificate|تنزيل الشهادة/ }).first().getAttribute('href');
    const pdf = await ap.ctx.request.get(pdfHref as string, { timeout: 60_000 });
    const pdfBytes = await pdf.body();
    log('AT-11: PDF with the verification code downloads as a valid PDF', pdf.status() === 200 && pdf.headers()['content-type']?.includes('application/pdf') && pdfBytes.subarray(0, 5).toString() === '%PDF-',
      `HTTP ${pdf.status()}, ${pdf.headers()['content-type']}, ${pdfBytes.length} bytes`);
    expect(pdfBytes.subarray(0, 5).toString()).toBe('%PDF-');

    // The key disappears when the panel is dismissed
    await ap.page.getByRole('button', { name: 'Done, hide the key' }).click();
    await expect(ap.page.locator('#coa-key')).toHaveCount(0);
    log('AT-11: the verification key is not on the page after the panel is dismissed', true);

    // The register and the detail never show the key
    await ap.page.goto('/en/coa/versions');
    expect(await ap.page.content()).not.toContain(token);
    expect(await ap.page.content()).toContain(certNo);
    const listText = await (await ap.ctx.request.get('/api/v1/wf4/coa')).text();
    expect(listText).not.toContain(token);
    expect(listText).not.toContain('verification');
    await ap.page.goto(`/en/coa/versions?cert=${certId}`);
    expect(await ap.page.content()).not.toContain(token);
    const noKeyPdf = await ap.ctx.request.get(`/api/v1/wf4/coa/${certId}/pdf`, { timeout: 60_000 });
    log('AT-11: register, detail and list JSON never show the key; PDF without the key still downloads', noKeyPdf.status() === 200,
      `list JSON and detail HTML checked, PDF without key HTTP ${noKeyPdf.status()}`);

    // ---- AT-12: public verification before revocation (anonymous session) ----
    const anon = await anonymousContext(browser); extra.push(anon.ctx);
    await anon.page.goto(`/en/coa/verify?token=${encodeURIComponent(token)}`);
    await expect(anon.page.locator('#verify-status')).toHaveText('Valid', { timeout: 30_000 });
    const fields = await anon.page.locator('[data-field]').evaluateAll((els) => els.map((e) => e.getAttribute('data-field')));
    const pageText = await anon.page.content();
    const fieldsOk = JSON.stringify([...fields].sort()) === JSON.stringify([...PUBLIC_FIELDS].sort());
    const leak = [noA, A.sample_id, 'sample_id', 'reason', 'product', 'signature'].filter((x) => pageText.includes(x));
    log('AT-12: anonymous check of a valid key shows Valid and exactly the seven public fields', fieldsOk && leak.length === 0 && anon.page.url().includes('/en/coa/verify') && anon.restHits.length === 0,
      `fields ${fields.length}, leaked tokens ${leak.length}, URL kept, /rest/v1/ requests ${anon.restHits.length}`);
    expect(fieldsOk).toBe(true);
    expect(leak).toEqual([]);
    expect(anon.restHits.length).toBe(0);
    await anon.page.goto(`/ar/coa/verify?token=${encodeURIComponent(token)}`);
    await expect(anon.page.locator('#verify-status')).toHaveText('Valid', { timeout: 30_000 });
    log('AT-12: Arabic public page is right-to-left and shows Valid', (await anon.page.evaluate(() => document.documentElement.dir)) === 'rtl');

    // ---- AT-11: lock on amendment while the certificate is active (QA amends; COA_ACTIVE_LOCK) ----
    const lock = await qp.ctx.request.post(`/api/v1/wf4/results/${A.result_id}/amend`, {
      data: { value_numeric: 11, reason: 'Amendment attempted while the CoA is active (4C-2 lock test)', password: passwordFor('qa') }, timeout: 60_000,
    });
    const lockBody = await lock.json().catch(() => null) as { error?: { code?: string } } | null;
    log('AT-11: amending a result of a sample with an active CoA is refused (COA_ACTIVE_LOCK)', lockBody?.error?.code === 'COA_ACTIVE_LOCK', `HTTP ${lock.status()}, code ${lockBody?.error?.code ?? '-'}`);
    expect(lockBody?.error?.code).toBe('COA_ACTIVE_LOCK');

    // ---- AT-11: revocation on the revoke screen ----
    await ap.page.goto('/en/coa/revoke');
    await ap.page.locator('#f-version').selectOption({ label: `${certNo} v1` });
    await ap.page.locator('#f-reason').fill('too short');
    await ap.page.locator('#f-password').fill(passwordFor('approver'));
    [resp] = await Promise.all([postTo(ap.page, '/revoke'), ap.page.getByRole('button', { name: 'Revoke version' }).click()]);
    body = await resp.json().catch(() => null) as { error?: { code?: string } } | null;
    await expect(alertWith(ap.page, /15 characters/)).toBeVisible({ timeout: 30_000 });
    log('AT-11: revocation with a reason under 15 characters is refused (REASON_REQUIRED)', body?.error?.code === 'REASON_REQUIRED', `HTTP ${resp.status()}, code ${body?.error?.code ?? '-'}`);
    expect(body?.error?.code).toBe('REASON_REQUIRED');

    await ap.page.locator('#f-reason').fill('Revoked in the 4C-2 browser test (SIMULATED).');
    await ap.page.locator('#f-password').fill('');
    [resp] = await Promise.all([postTo(ap.page, '/revoke'), ap.page.getByRole('button', { name: 'Revoke version' }).click()]);
    body = await resp.json().catch(() => null) as { error?: { code?: string } } | null;
    await expect(alertWith(ap.page, /Re-enter your password/)).toBeVisible({ timeout: 30_000 });
    log('AT-11: revocation without a password is refused (REAUTH_REQUIRED)', body?.error?.code === 'REAUTH_REQUIRED', `HTTP ${resp.status()}, code ${body?.error?.code ?? '-'}`);

    await ap.page.locator('#f-password').fill(passwordFor('approver'));
    [resp] = await Promise.all([postTo(ap.page, '/revoke'), ap.page.getByRole('button', { name: 'Revoke version' }).click()]);
    await expect(ap.page.getByRole('status').filter({ hasText: /Revoked and signed|تم الإبطال/ })).toBeVisible({ timeout: 30_000 });
    log('AT-11: revocation with a reason of 15+ characters and a password succeeds (CoA Revoke signed)', resp.status() < 300, `HTTP ${resp.status()}`);

    // Second revocation of the same version, on the same page (AT-11: ALREADY_REVOKED)
    await ap.page.locator('#f-reason').fill('A second revocation of the same version (4C-2)');
    await ap.page.locator('#f-password').fill(passwordFor('approver'));
    [resp] = await Promise.all([postTo(ap.page, '/revoke'), ap.page.getByRole('button', { name: 'Revoke version' }).click()]);
    body = await resp.json().catch(() => null) as { error?: { code?: string } } | null;
    await expect(alertWith(ap.page, /already revoked/)).toBeVisible({ timeout: 30_000 });
    log('AT-11: second revocation of the same version is refused (ALREADY_REVOKED)', body?.error?.code === 'ALREADY_REVOKED', `HTTP ${resp.status()}, code ${body?.error?.code ?? '-'}`);
    expect(body?.error?.code).toBe('ALREADY_REVOKED');

    await ap.page.goto('/en/coa/revoke');
    await expect(ap.page.locator('table').first()).toContainText(certNo, { timeout: 30_000 });
    log('AT-11: revocation history lists the revoked certificate', true, certNo);

    // ---- AT-12: after revocation the public page shows Revoked with revoked_at ----
    const anon2 = await anonymousContext(browser); extra.push(anon2.ctx);
    await anon2.page.goto(`/en/coa/verify?token=${encodeURIComponent(token)}`);
    await expect(anon2.page.locator('#verify-status')).toHaveText('Revoked', { timeout: 30_000 });
    const revokedAt = await anon2.page.locator('[data-field="revoked_at"]').innerText();
    log('AT-12: public check after revocation shows Revoked with revoked_at', revokedAt !== '—', `revoked_at present: ${revokedAt !== '—'}`);
    expect(revokedAt).not.toBe('—');

    // ---- AT-12: unknown key and input error (422) ----
    await anon2.page.goto('/en/coa/verify');
    await anon2.page.locator('#f-token').fill('z'.repeat(40));
    await anon2.page.locator('#f-verify').click();
    await expect(anon2.page.locator('#verify-status')).toHaveText('Not Found', { timeout: 30_000 });
    log('AT-12: unknown key shows Not Found', true);
    await anon2.page.locator('#f-token').fill('');
    const [empty] = await Promise.all([anon2.page.waitForResponse((r) => r.url().includes('/api/v1/wf4/coa/verify'), { timeout: 30_000 }),
      anon2.page.locator('#f-verify').click()]);
    await expect(alertWith(anon2.page, /not valid/)).toBeVisible({ timeout: 30_000 });
    log('AT-12: empty key is refused by the server (422 VALIDATION) and shown as an input error', empty.status() === 422, `HTTP ${empty.status()}`);
    expect(empty.status()).toBe(422);
  } finally {
    for (const s of Object.values(sessions)) if (s) await s.ctx.close();
    for (const c of extra) await c.close();
    const summary = { tag: 'SIMULATED-4C2', steps, passed: steps.filter((s) => s.ok).length, total: steps.length, note: 'No verification key, password or token is recorded here.' };
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(`${evidenceDir}/coa_flow_4c2.json`, JSON.stringify(summary, null, 1));
  }
});
