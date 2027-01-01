// Station 5C-3 (DEC-98): browser flow for M24 (PG-ADM-DEPTS, PG-ADM-SITES, PG-ADM-IMPORT) and the 0047 proofs:
// GAP-5C2-SELF-REVIEW (SELF_REVIEW_FORBIDDEN, 403) and D-5C2-4 (TRAINING_COORDINATOR on PG-DOC-TRAINING).
// Every record written here is tagged SIMULATED-5C3 and is kept (DEC-09: no hard delete).
// Evidence: tests/evidence/w5-5c3/flow_5c3.json (no credentials, no session tokens).
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { personaContext, evidenceDir, SOP_FIXTURE_USER_ID, login, DENIED_RE, type Persona } from './helpers';

type Step = { step: string; ok: boolean; [k: string]: unknown };
const steps: Step[] = [];
const failures: string[] = [];
let restTotal = 0;
const relogins: string[] = [];
const rec = (step: string, ok: boolean, detail: Record<string, unknown> = {}) => {
  steps.push({ step, ok, ...detail });
  if (!ok) failures.push(step);
};

const stamp = Date.now();
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

// One signed-in context per persona, kept open for the whole flow and closed at the end.
const open = new Map<Persona, { ctx: BrowserContext; page: Page; restHits: string[] }>();
async function as(browser: Browser, who: Persona) {
  let s = open.get(who);
  if (!s) {
    s = await personaContext(browser, who);
    open.set(who, s);
  }
  return s;
}
async function go(who: Persona, browser: Browser, path: string) {
  const s = await as(browser, who);
  await s.page.goto(path, { waitUntil: 'load', timeout: 60_000 });
  if (/\/auth\/login/.test(s.page.url())) {
    relogins.push(`${who} ${path}`);
    await login(s.page, who);
    await s.page.goto(path, { waitUntil: 'load', timeout: 60_000 });
  }
  await s.page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  return s.page;
}
async function api(who: Persona, browser: Browser, method: 'GET' | 'POST' | 'PATCH', url: string, data?: unknown) {
  const s = await as(browser, who);
  const r =
    method === 'GET' ? await s.ctx.request.get(url)
    : method === 'PATCH' ? await s.ctx.request.patch(url, { data: data ?? {} })
    : await s.ctx.request.post(url, { data: data ?? {} });
  const json = await r.json().catch(() => null);
  // Success bodies are { ok, data, correlation_id }; refusals carry error.code in the same envelope.
  return { status: r.status(), body: json?.data ?? null, json, code: (json as { error?: { code?: string } } | null)?.error?.code ?? null };
}
const refusedAlert = (page: Page, code: string) =>
  page.getByRole('alert').filter({ hasText: new RegExp(`Refused by the server \\(${code}\\)|تم الرفض من الخادم \\(${code}\\)`) });

test.describe.serial('Station 5C-3 flow (SIMULATED-5C3)', () => {
  test('M24 screens, 0047 proofs and zero /rest/v1/', async ({ browser }) => {
    test.setTimeout(3_000_000);
    try {
      // ---------- 1. PG-ADM-DEPTS: update with the current version, then a stale write is refused (409) ----------
      const deptsRes = await api('admin', browser, 'GET', '/api/v1/wf5/departments');
      const depts = (deptsRes.body ?? []) as { id: string; code: string; name: string; version: number; manager_id: string | null }[];
      const d = depts[0];
      rec('admin: department list readable', deptsRes.status === 200 && !!d, { status: deptsRes.status, count: depts.length });

      let page = await go('admin', browser, '/en/adm/depts');
      rec('admin: PG-ADM-DEPTS opens (no refusal)', !DENIED_RE.test(await page.locator('body').innerText()));
      await page.selectOption('#f-dept-update select[name=department_id]', d.id);
      await page.fill('#f-dept-update input[name=reason]', 'SIMULATED-5C3 department update test');
      await page.locator('#f-dept-update button[type=submit]').click();
      await expect(page.getByRole('status').filter({ hasText: /Done\./ })).toBeVisible({ timeout: 30_000 });
      const afterUpd = ((await api('admin', browser, 'GET', '/api/v1/wf5/departments')).body as typeof depts).find((x) => x.id === d.id);
      rec('admin: department updated with the known version (version +1)', afterUpd?.version === d.version + 1, { before: d.version, after: afterUpd?.version });
      rec('admin: manager preserved by a name-only edit (no silent clear)', (afterUpd?.manager_id ?? null) === (d.manager_id ?? null), {
        manager_before_set: d.manager_id !== null,
      });

      // Stale write: the page keeps the version it loaded; another writer bumps the version first.
      page = await go('admin', browser, '/en/adm/depts');
      await page.selectOption('#f-dept-update select[name=department_id]', d.id);
      await page.fill('#f-dept-update input[name=reason]', 'SIMULATED-5C3 stale write test');
      const bump = await api('admin', browser, 'PATCH', `/api/v1/wf5/departments/${d.id}`, {
        expected_version: afterUpd?.version ?? d.version + 1, name: d.name, manager_user_id: afterUpd?.manager_id ?? null, reason: 'SIMULATED-5C3 version bump',
      });
      rec('admin: API bump with the current version accepted', bump.status === 200, { status: bump.status });
      await page.locator('#f-dept-update button[type=submit]').click();
      await expect(refusedAlert(page, 'VERSION_CONFLICT')).toBeVisible({ timeout: 30_000 });
      rec('admin: stale department write refused with VERSION_CONFLICT (409)', true, { status: 409 });

      // ---------- 2. PG-ADM-SITES: create a site and a location (SUPER_ADMIN) ----------
      const SITE = `S5C3-${stamp}`;
      const LOC = `L5C3-${stamp}`;
      page = await go('admin', browser, '/en/adm/sites');
      await page.fill('#f-site-upsert input[name=code]', SITE);
      await page.fill('#f-site-upsert input[name=name]', `SIMULATED 5C-3 site ${stamp}`);
      await page.fill('#f-site-upsert input[name=reason]', 'SIMULATED-5C3 site test');
      await page.locator('#f-site-upsert button[type=submit]').click();
      await expect(page.locator('#f-site-upsert').getByRole('status').filter({ hasText: /Done\./ })).toBeVisible({ timeout: 30_000 });
      const sites = ((await api('admin', browser, 'GET', '/api/v1/wf5/sites')).body ?? []) as { id: string; code: string }[];
      const site = sites.find((s) => s.code === SITE);
      rec('admin: site created and listed', !!site, { found: !!site });
      if (site) {
        await expect(page.locator(`#f-location-upsert select[name=site_id] option`, { hasText: SITE })).toHaveCount(1, { timeout: 30_000 });
        await page.selectOption('#f-location-upsert select[name=site_id]', site.id);
        await page.fill('#f-location-upsert input[name=code]', LOC);
        await page.fill('#f-location-upsert input[name=reason]', 'SIMULATED-5C3 location test');
        await page.locator('#f-location-upsert button[type=submit]').click();
        await expect(page.locator('#f-location-upsert').getByRole('status').filter({ hasText: /Done\./ })).toBeVisible({ timeout: 30_000 });
        let locFound = false;
        for (let i = 0; i < 10 && !locFound; i++) {
          const locs = ((await api('admin', browser, 'GET', '/api/v1/wf5/locations')).body ?? []) as { code: string; site_id: string }[];
          locFound = locs.some((l) => l.code === LOC && l.site_id === site.id);
          if (!locFound) await page.waitForTimeout(1_000);
        }
        rec('admin: location created and listed under the site', locFound, {});
      }

      // ---------- 3. PG-ADM-IMPORT: dry run of an allowed entity, then a regulated entity refused by the server ----------
      const hashDry = sha(`SIMULATED 5C3 dry ${stamp}`);
      page = await go('qa', browser, '/en/adm/import');
      await page.fill('#f-import-dryrun input[name=batch_code]', `SIM5C3-DRY-${stamp}`);
      await page.selectOption('#f-import-dryrun select[name=target_entity]', 'departments');
      await page.fill('#f-import-dryrun input[name=content_hash]', hashDry);
      await page.fill('#f-import-dryrun input[name=total_rows]', '1');
      await page.fill('#f-import-dryrun input[name=valid_rows]', '1');
      await page.fill('#f-import-dryrun input[name=error_rows]', '0');
      await page.fill('#f-import-dryrun input[name=reason]', 'SIMULATED-5C3 dry run test');
      await page.locator('#f-import-dryrun button[type=submit]').click();
      await expect(page.locator('#f-import-dryrun').getByRole('status').filter({ hasText: /Done\./ })).toBeVisible({ timeout: 30_000 });
      const batches1 = ((await api('qa', browser, 'GET', '/api/v1/wf5/import-batches')).body ?? []) as { batch_code: string }[];
      rec('qa: dry run for departments recorded', batches1.some((b) => b.batch_code === `SIM5C3-DRY-${stamp}`), {});

      await page.fill('#f-import-dryrun input[name=batch_code]', `SIM5C3-REG-${stamp}`);
      await page.selectOption('#f-import-dryrun select[name=target_entity]', 'audit_events');
      await page.locator('#f-import-dryrun button[type=submit]').click();
      await expect(refusedAlert(page, 'REGULATED_ENTITY_BLOCKED')).toBeVisible({ timeout: 30_000 });
      const batches2 = ((await api('qa', browser, 'GET', '/api/v1/wf5/import-batches')).body ?? []) as { batch_code: string }[];
      rec('qa: regulated entity refused and no batch row created', !batches2.some((b) => b.batch_code === `SIM5C3-REG-${stamp}`), {});

      // ---------- 4. GAP-5C2-SELF-REVIEW: the QA officer who created a version tries to review it ----------
      const docs = ((await api('qa', browser, 'GET', '/api/v1/wf5/documents')).body ?? []) as { id: string }[];
      const docId = docs[0]?.id ?? '';
      const VLABEL = `S5C3-${stamp}`;
      const created = await api('qa', browser, 'POST', `/api/v1/wf5/documents/${docId}/versions`, {
        version_label: VLABEL, storage_key: `sim://5c3/${stamp}.txt`, content_hash: sha(`SIMULATED 5C3 ${stamp}`), reason: 'SIMULATED-5C3 self review probe',
      });
      rec('qa: version created for the self-review probe', created.status === 201, { status: created.status });
      const vlist = ((await api('qa', browser, 'GET', `/api/v1/wf5/documents/${docId}/versions`)).body ?? []) as { id: string; version_label: string }[];
      const versionId = vlist.find((v) => v.version_label === VLABEL)?.id ?? '';

      page = await go('qa', browser, '/en/doc/review');
      await page.selectOption('select[name=doc]', docId);
      await expect(page.locator('select[name=version] option', { hasText: VLABEL })).toHaveCount(1, { timeout: 30_000 });
      await page.selectOption('select[name=version]', versionId);
      await page.fill('#f-review input[name=comment]', 'SIMULATED-5C3 self review attempt');
      await page.locator('#f-review button[type=submit]').click();
      await expect(refusedAlert(page, 'SELF_REVIEW_FORBIDDEN')).toBeVisible({ timeout: 30_000 });
      const selfRows = await api('qa', browser, 'GET', `/api/v1/wf5/versions/${versionId}/reviews`);
      rec('GAP-5C2-SELF-REVIEW: QA author refused with SELF_REVIEW_FORBIDDEN and no review row', selfRows.status === 200 && (selfRows.body as unknown[]).length === 0, { code: 'SELF_REVIEW_FORBIDDEN', reviews: (selfRows.body as unknown[] | null)?.length ?? null });

      const other = await api('tech', browser, 'POST', `/api/v1/wf5/versions/${versionId}/reviews`, { decision: 'REVIEWED', comment: 'SIMULATED-5C3 independent review' });
      rec('GAP-5C2-SELF-REVIEW: a different reviewer (TECH_REVIEWER) is still allowed', other.status === 201, { status: other.status });

      // ---------- 5. D-5C2-4: TRAINING_COORDINATOR on PG-DOC-TRAINING ----------
      page = await go('trainco', browser, '/en/doc/training');
      let body = (await page.locator('body').innerText());
      rec('trainco: PG-DOC-TRAINING opens in en (no refusal)', !DENIED_RE.test(body));
      rec('trainco: document list is visible', (await page.locator('select[name=doc] option').count()) > 0, {});
      page = await go('trainco', browser, '/ar/doc/training');
      body = (await page.locator('body').innerText());
      rec('trainco: PG-DOC-TRAINING opens in ar (no refusal)', !DENIED_RE.test(body) && (await page.evaluate(() => document.documentElement.dir)) === 'rtl');
      for (const route of ['/en/doc/control', '/en/doc/review']) {
        const p2 = await go('trainco', browser, route);
        rec(`trainco: ${route} still refused`, DENIED_RE.test(await p2.locator('body').innerText()), { route });
      }

      // Find a document with no assignment for the fixture user (SOP fixture only, DEC-09: nothing is deleted).
      let freeDoc = '';
      for (const d2 of docs.slice(0, 40)) {
        const s = await api('qa', browser, 'GET', `/api/v1/wf5/documents/${d2.id}/sop`);
        const list = (s.body ?? []) as { user_id: string }[];
        if (!list.some((a) => a.user_id === SOP_FIXTURE_USER_ID)) { freeDoc = d2.id; break; }
      }
      rec('a document without this SOP assignment exists', freeDoc !== '', {});
      page = await go('trainco', browser, '/en/doc/training');
      await page.selectOption('select[name=doc]', freeDoc);
      await page.fill('#f-sop input[name=user_id]', SOP_FIXTURE_USER_ID);
      await page.fill('#f-sop input[name=due_at]', '2027-06-30T09:00');
      await page.fill('#f-sop input[name=reason]', 'SIMULATED-5C3 training coordinator assignment');
      await page.locator('#f-sop button[type=submit]').click();
      await expect(page.getByRole('status').filter({ hasText: /Assignment created\.|تم إسناد التكليف\./ })).toBeVisible({ timeout: 30_000 });
      const sopAfter = ((await api('qa', browser, 'GET', `/api/v1/wf5/documents/${freeDoc}/sop`)).body ?? []) as { user_id: string }[];
      rec('trainco: SOP assignment created through the UI', sopAfter.some((a) => a.user_id === SOP_FIXTURE_USER_ID), {});

      const tcVersion = await api('trainco', browser, 'POST', `/api/v1/wf5/documents/${freeDoc}/versions`, {
        version_label: `TC-${stamp}`, storage_key: `sim://5c3/tc-${stamp}`, content_hash: sha(`tc ${stamp}`), reason: 'SIMULATED-5C3 coordinator refusal probe',
      });
      rec('trainco: version creation refused (403)', tcVersion.status === 403, { status: tcVersion.status, code: tcVersion.code });
      const tcReview = await api('trainco', browser, 'POST', `/api/v1/wf5/versions/${versionId}/reviews`, { decision: 'REVIEWED', comment: 'SIMULATED-5C3 coordinator refusal probe' });
      rec('trainco: review refused (403)', tcReview.status === 403, { status: tcReview.status, code: tcReview.code });
    } finally {
      restTotal = [...open.values()].reduce((n, s) => n + s.restHits.length, 0);
      for (const s of open.values()) await s.ctx.close();
      fs.mkdirSync(evidenceDir, { recursive: true });
      const failed = steps.filter((s) => !s.ok).length;
      fs.writeFileSync(`${evidenceDir}/flow_5c3.json`, JSON.stringify({ steps, failures, rest_requests: restTotal, relogins, pass: steps.length - failed, fail: failed }, null, 1));
    }
    expect(failures, 'flow failures').toEqual([]);
    expect(restTotal, 'zero /rest/v1/ requests').toBe(0);
  });
});
