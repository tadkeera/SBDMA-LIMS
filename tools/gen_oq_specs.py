"""Generate Playwright OQ specs for AT-01..AT-34 from docs/validation/OQ_AT01_34_MASTER.csv.
Every AT gets at least one tagged test. Built flows get real assertions; anything not built
or deferred gets test.fixme with the reason (NOT_IN_DEMO / DEFERRED / NO_TEST_ACCOUNT)."""
import csv, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = list(csv.DictReader(open(os.path.join(ROOT, 'docs/validation/OQ_AT01_34_MASTER.csv'), encoding='utf-8-sig')))
DOMAINS = {
 '01-samples-and-custody': ['AT-01','AT-02','AT-30','AT-31','AT-32'],
 '02-testing-instruments-training': ['AT-03','AT-04','AT-05'],
 '03-results-oos-retest-review-coa': ['AT-06','AT-07','AT-08','AT-09','AT-10','AT-11','AT-12'],
 '04-security-rbac-backup-portability': ['AT-13','AT-14','AT-33','AT-34'],
 '05-regulatory-ai-resources': ['AT-15','AT-16','AT-17','AT-18','AT-19','AT-20','AT-21','AT-22','AT-23'],
 '06-offline-and-validation': ['AT-24','AT-25','AT-26','AT-27','AT-28','AT-29'],
}
by_id = {r['AT_ID']: r for r in rows}
assert sorted(by_id) == sorted(f'AT-{i:02d}' for i in range(1, 35)), 'master must contain AT-01..AT-34'
owner_of = {a: d for d, ats in DOMAINS.items() for a in ats}
assert len(owner_of) == 34

NOT_IN_DEMO = 'NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.'
DEFERRED = {
 'AT-14': 'DEFERRED: restore test is tied to the backup work (DEC-55); requires the backup runbook execution.',
 'AT-34': 'DEFERRED: portability proof of concept is tied to the backup and export work (DEC-55).',
}
# Built flows. Each value is a list of (suffix, body, layer_status) where layer_status is 'PARTIAL' or None.
BUILT = {
 'AT-01': [('read: synthetic sample visible to SUPER_ADMIN', '''
    await login(page, 'admin');
    await page.goto('/dashboard/samples');
    await expect(page.getByText('DEMO-S-0001').first()).toBeVisible();
    await page.screenshot({ path: ev('AT-01-samples.png'), fullPage: true });''', 'PARTIAL: read part only. Intake, accession, and label flows are not built (see the skipped test below).')],
 'AT-10': [('audit trail shows rows to SUPER_ADMIN', '''
    await login(page, 'admin');
    await page.goto('/dashboard/m/audit');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await page.screenshot({ path: ev('AT-10-audit.png'), fullPage: true });''', 'PARTIAL: read-only audit view. Append-only enforcement is checked in the database layer (T-DB-22, oq_db_checks).')],
 'AT-13': [('anonymous access to protected screens redirects to login', '''
    for (const p of ['/dashboard/rbac', '/dashboard/settings', '/dashboard/m/audit']) {
      await page.goto(p);
      await expect(page).toHaveURL(/\\/login/);
    }''', None),
   ('ANALYST is denied admin screens', '''
    await login(page, 'analyst');
    await page.goto('/dashboard/settings');
    await expect(page.getByText('لمسؤول النظام').first()).toBeVisible();
    await page.goto('/dashboard/rbac');
    await expect(page.getByText('لمسؤول النظام').first()).toBeVisible();''', None),
   ('service role key is absent from the served login page', '''
    await page.goto('/login');
    const html = await page.content();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
    expect(key.length > 20 ? html.includes(key) : false).toBe(false);''', None)],
 'AT-33': [('SUPER_ADMIN sees the RBAC matrix with the approve column', '''
    await login(page, 'admin');
    await page.goto('/dashboard/rbac');
    await expect(page.getByText('Approve / Sign').first()).toBeVisible();
    await page.screenshot({ path: ev('AT-33-rbac-admin.png'), fullPage: true });''', None),
   ('ANALYST and QA_OFFICER are denied the RBAC screen', '''
    await login(page, 'analyst');
    await page.goto('/dashboard/rbac');
    await expect(page.getByText('لمسؤول النظام').first()).toBeVisible();
    await page.context().clearCookies();
    await login(page, 'qa');
    await page.goto('/dashboard/rbac');
    await expect(page.getByText('لمسؤول النظام').first()).toBeVisible();''', 'PARTIAL: screen level only for SUPER_ADMIN, ANALYST, QA_OFFICER. Derived roles are checked in the database layer.')],
}
FIXME_EXTRA = {
 'AT-33': [('derived roles (AUDITOR, INSTRUMENT_OFFICER, INVENTORY_OFFICER, TRAINING_COORDINATOR, AI_SERVICE) screen denial', 'NO_TEST_ACCOUNT: no Demo account for these roles. DB check AT-33 derived_roles_no_approve_sign covers the permission data.')],
}

def ts_str(s):
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"

def test_block(at, suffix, body, reason, fixme):
    r = by_id[at]
    pri = r['Priority_Risk'].replace(' - ', '-').replace(' ', '')
    pages = [p.strip() for p in r['Approved_Page_IDs'].split(',') if p.strip()]
    tags = [f'@{at}', f'@{pri}'] + [f'@{p}' for p in pages if re.fullmatch(r'[A-Za-z0-9-]+', p)]
    title = f"{at} {suffix}"
    tag_js = ', '.join(ts_str(t) for t in tags)
    head = f"test({ts_str(title)}, {{ tag: [{tag_js}] }}, async ({{ page }}) => {{"
    if fixme:
        return f"""
{head}
  test.fixme(true, {ts_str(reason)});
}});
"""
    ann = ""
    if reason:
        ann = f"\n  test.info().annotations.push({{ type: 'OQ_STATUS', description: {ts_str(reason)} }});"
    return f"""
{head}{ann}{body}
}});
"""

# Wave 2 ATs whose browser flows are built and enabled in the UI specs (08, 09). The generic OQ scenario skeleton stays fixme
# with an accurate reason; the remaining steps are not built in the Demo (2C-4b).
WAVE2_COVERED_UI = {
    'AT-03': 'PENDING_WAVE: browser flows are enabled in 08-ui-forms-wave1-wave2 and 09-ui-wave1-closure (refusal on draft, acceptance with Effective versions). Remaining steps depend on the Wave 3 pages PG-TST-SPEC-VERSIONS (M06) and PG-LES-RUN (M10).',
    'AT-04': 'PENDING_WAVE: instrument registration and calibration are enabled in 08-ui-forms-wave1-wave2. Remaining steps depend on the Wave 3 page PG-LES-RUN (M10).',
    'AT-05': 'PENDING_WAVE: competency and self-authorization refusals are enabled in 08-ui-forms-wave1-wave2. Remaining steps depend on the Wave 3 page PG-LES-RUN (M10).',
}
# Wave 3 ATs whose pages are not UI in Wave 2 (Wave 2 builds only server logic and gates for them).
WAVE3_PENDING = {
    'AT-08': 'PENDING_WAVE: Wave 3 page PG-LES-RUN (M10). Wave 2 builds server logic only.',
    'AT-16': 'PENDING_WAVE: Wave 3 page PG-TST-SPEC-VERSIONS (M06). Wave 2 builds server logic only.',
    'AT-17': 'PENDING_WAVE: Wave 3 page PG-TST-SPEC-VERSIONS (M06). Wave 2 builds server logic only.',
}

def fixme_for(at):
    if at in DEFERRED:
        return DEFERRED[at]
    if at in WAVE2_COVERED_UI:
        return WAVE2_COVERED_UI[at]
    if at in WAVE3_PENDING:
        return WAVE3_PENDING[at]
    return NOT_IN_DEMO

HEADER = """// GENERATED by tools/gen_oq_specs.py from docs/validation/OQ_AT01_34_MASTER.csv. Do not edit by hand.
import {{ test, expect }} from '@playwright/test';
import {{ createHash }} from 'node:crypto';
import {{ login, ev, MUTATING, MUTATING_SKIP, RUN, SUPA, ANON, personaContext, accessTokenOf, restGet, restWriteStatus, record }} from './helpers';

"""

# Wave 1 ATs whose write flows are covered by the gated template (tools/oq_templates/w1_gated_writes.ts).
# The generic "full OQ scenario" placeholder is not emitted for them.
GATED_TEMPLATE = os.path.join(ROOT, 'tools/oq_templates/w1_gated_writes.ts')
GATED_DOMAIN = '01-samples-and-custody'
GATED_COVERED = {'AT-01', 'AT-02', 'AT-30', 'AT-31', 'AT-32'}
FORBIDDEN_DOMAIN = '04-security-rbac-backup-portability'
FORBIDDEN_TEMPLATE = os.path.join(ROOT, 'tools/oq_templates/w1_forbidden_states.ts')

def analyst_excluded_routes():
    """Wave 1 routes (web/lib/w1/pages.ts) whose roles list does not contain ANALYST. Must be 12 (see Station 1C)."""
    src = open(os.path.join(ROOT, 'web/lib/w1/pages.ts'), encoding='utf-8').read()
    # Only the Wave 1 block: pages.ts also lists Wave 2 pages (from Station 2C-2) below the first Wave 2 comment.
    src = src.split('  // Wave 2,', 1)[0]
    routes = []
    for line in src.splitlines():
        m = re.search(r'route: "([^"]+)"', line)
        if not m or 'roles: [' not in line:
            continue
        roles = re.search(r'roles: \[([^\]]*)\]', line).group(1)
        if 'ANALYST' not in roles:
            routes.append(m.group(1))
    assert len(routes) == 12, f'expected 12 ANALYST-excluded Wave 1 pages, found {len(routes)}'
    return routes

def forbidden_template():
    body = open(FORBIDDEN_TEMPLATE, encoding='utf-8').read()
    return body.replace('__W1_ANALYST_EXCLUDED__', json.dumps(analyst_excluded_routes()))

def localize(body):
    """Old unprefixed routes move to the locale segment. Login regex is emitted as \\/ar\\/auth\\/login."""
    body = body.replace("'/dashboard", "'/ar/dashboard").replace("'/login'", "'/ar/auth/login'")
    return body.replace("/\\/login/", "/\\/ar\\/auth\\/login/")
os.makedirs(os.path.join(ROOT, 'web/tests/e2e/oq'), exist_ok=True)
summary = {}
for domain, ats in DOMAINS.items():
    out = [HEADER.format()]
    if domain == GATED_DOMAIN:
        out.append(open(GATED_TEMPLATE, encoding='utf-8').read())
    if domain == FORBIDDEN_DOMAIN:
        out.append(forbidden_template())
    for at in ats:
        built = BUILT.get(at, [])
        if built:
            for suffix, body, reason in built:
                out.append(test_block(at, suffix, localize(body), reason, False))
            if at in FIXME_EXTRA:
                for suffix, reason in FIXME_EXTRA[at]:
                    out.append(test_block(at, suffix, '', reason, True))
            # Remaining OQ steps of this AT are not built in the Demo.
            if at not in ('AT-13', 'AT-33') and at not in GATED_COVERED:
                out.append(test_block(at, 'full OQ scenario (write and workflow steps)', '', fixme_for(at), True))
        elif at not in GATED_COVERED:
            out.append(test_block(at, 'OQ scenario (' + by_id[at]['Domain_Module'] + ')', '', fixme_for(at), True))
        summary[at] = domain
    open(os.path.join(ROOT, 'web/tests/e2e/oq', domain + '.spec.ts'), 'w', encoding='utf-8').write(''.join(out))
print('generated', len(DOMAINS), 'spec files, ATs:', len(summary))
