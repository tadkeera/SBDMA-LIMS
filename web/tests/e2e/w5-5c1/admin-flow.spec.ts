// Station 5C-1 (DEC-96 §2.3): the click-through flow. Admin writes on PG-ADM-ROLEMATRIX (revoke, then restore the original
// scope note "quality setup"), a derived-role refusal (DEC-58), the write shows on PG-ADM-AUDIT for AUDITOR, the CSV on
// PG-RPT-AUDIT (STD-21 + PROVISIONAL), a refused write by AUDITOR (server 403), and the session end on PG-ADM-LOGINS.
// Tests are tagged SIMULATED-5C1. Evidence: tests/evidence/w5-5c1/admin_flow_5c1.json (no credentials, no tokens).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { personaContext, evidenceDir } from './helpers';

const ORIGINAL_SCOPE = 'quality setup'; // 0006_rbac_seed.sql line 61: ('QA_OFFICER','admin','quality setup')

test('admin flow: role matrix write, derived refusal, audit view, CSV export, session end (SIMULATED-5C1)', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const steps: Record<string, unknown>[] = [];
  const admin = await personaContext(browser, 'admin');
  const aud = await personaContext(browser, 'auditor');
  try {
    // 1. Admin: revoke then restore QA_OFFICER / admin with the original scope note.
    const apage = admin.page;
    await apage.goto('/en/adm/rolematrix', { waitUntil: 'load', timeout: 60_000 });
    const form = apage.locator('#f-matrix');
    const submitMatrix = async (role: string, perm: string, grant: boolean, reason: string) => {
      await form.locator('select[name=role_code]').selectOption(role);
      await form.locator('select[name=permission_code]').selectOption(perm);
      await form.locator('select[name=grant]').selectOption(grant ? 'true' : 'false');
      await form.locator('input[name=reason]').fill(reason);
      await form.locator('button[type=submit]').click();
      const msg = form.locator('[role=status], [role=alert]');
      await msg.waitFor({ timeout: 30_000 });
      const text = (await msg.innerText()).trim();
      await apage.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
      return text;
    };
    const revoke = await submitMatrix('QA_OFFICER', 'admin', false, 'SIMULATED-5C1 revoke probe');
    steps.push({ step: 'revoke QA_OFFICER/admin', message: revoke });
    expect(revoke).toContain('Done.');
    const grant = await submitMatrix('QA_OFFICER', 'admin', true, ORIGINAL_SCOPE);
    steps.push({ step: 'grant QA_OFFICER/admin with original scope note', message: grant });
    expect(grant).toContain('Done.');

    // 2. Derived role refusal (DEC-58): AUDITOR may not hold approve_sign. The server must refuse, in the UI.
    const refusal = await submitMatrix('AUDITOR', 'approve_sign', true, 'SIMULATED-5C1 refusal probe');
    steps.push({ step: 'grant AUDITOR/approve_sign (derived role)', message: refusal });
    expect(refusal).toContain('DERIVED_ROLE_NO_APPROVE_SIGN');

    await apage.goto('/en/adm/rolematrix', { waitUntil: 'load', timeout: 60_000 });
    const matrixBody = (await apage.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
    const restored = matrixBody.includes(ORIGINAL_SCOPE);
    steps.push({ step: 'matrix shows original scope note', restored });
    expect(restored, 'original scope note visible').toBe(true);

    // 3. Auditor: the write appears on PG-ADM-AUDIT.
    const auditPage = aud.page;
    await auditPage.goto('/en/adm/audit', { waitUntil: 'load', timeout: 60_000 });
    await auditPage.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
    const auditBody = (await auditPage.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
    const auditSeen = auditBody.includes('role_permissions');
    steps.push({ step: 'AUDITOR sees role_permissions write on PG-ADM-AUDIT', seen: auditSeen });
    expect(auditSeen, 'audit shows the role-matrix write').toBe(true);

    // 4. Auditor: refused direct write (server 403, not only hidden in the UI).
    const direct = await auditPage.request.post('/api/v1/wf5/role-matrix', {
      data: { role_code: 'QA_OFFICER', permission_code: 'admin', grant: false, reason: 'SIMULATED-5C1 auditor write attempt' },
    });
    steps.push({ step: 'AUDITOR POST role-matrix refused', status: direct.status() });
    expect(direct.status()).toBe(403);

    // 5. Auditor: CSV export on PG-RPT-AUDIT, provisional file with STD-21 header.
    await auditPage.goto('/en/rpt/audit', { waitUntil: 'load', timeout: 60_000 });
    const exportForm = auditPage.locator('#f-export');
    await exportForm.locator('input[name=reason]').fill('SIMULATED-5C1 export check');
    const [dl] = await Promise.all([
      auditPage.waitForEvent('download', { timeout: 60_000 }),
      exportForm.locator('button[type=submit]').click(),
    ]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    const csvName = dl.suggestedFilename();
    const csvChecks = { name: csvName, std21: csv.includes('STD-21'), provisional: csv.includes('PROVISIONAL'), name_ok: csvName.endsWith('-PROVISIONAL.csv') };
    steps.push({ step: 'AUDITOR CSV export on PG-RPT-AUDIT', ...csvChecks, lines: csv.split('\n').length });
    expect(csvChecks.std21 && csvChecks.provisional && csvChecks.name_ok, 'CSV checks').toBe(true);

    // 6. Admin: record a sign-in session (sessions/login; the app does not record it on sign-in yet, see report),
    //    then end own session on PG-ADM-LOGINS (last step: this signs the admin context out).
    const rec = await apage.request.post('/api/v1/wf5/sessions/login', { data: { client_label: 'SIMULATED-5C1 browser session' } });
    steps.push({ step: 'record sign-in session (sessions/login)', status: rec.status() });
    expect(rec.status()).toBe(201);
    await apage.goto('/en/adm/logins', { waitUntil: 'load', timeout: 60_000 });
    const endForm = apage.locator('#f-end-session');
    const [endRes] = await Promise.all([
      apage.waitForResponse((r) => r.url().includes('/api/v1/wf5/sessions/end'), { timeout: 60_000 }),
      endForm.locator('button[type=submit]').click(),
    ]);
    steps.push({ step: 'admin ends own session (PG-ADM-LOGINS)', status: endRes.status() });
    expect(endRes.status()).toBe(200);
  } finally {
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(`${evidenceDir}/admin_flow_5c1.json`, JSON.stringify({ rest_requests: admin.restHits.length + aud.restHits.length, steps }, null, 1));
    await admin.ctx.close();
    await aud.ctx.close();
  }
  expect(admin.restHits.length + aud.restHits.length, 'zero /rest/v1/ requests').toBe(0);
});
