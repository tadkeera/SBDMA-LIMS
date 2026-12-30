"""Build the OQ baseline run: DB checks (live), API results, E2E results -> per-AT roll-up.
Rollup rule (no false positives):
  FAIL      if any layer item failed
  PASS      if every item passed and none is partial or skipped
  PARTIAL   if some item passed (or is partial) and some item is skipped or partial
  DEFERRED  if all items skipped and the reason is DEFERRED
  PENDING_WAVE if all items skipped and the reason is NOT_IN_DEMO (renamed in Station 2C; same logic) or NO_TEST_ACCOUNT -> SKIPPED (NO_TEST_ACCOUNT) (mixed reasons -> SKIPPED)
Usage: source /home/user/work/load_tokens.sh; python3 tools/oq_report.py"""
import csv, json, os, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sb_query import run
EV = os.path.join(ROOT, 'tests/evidence/oq-latest')
os.makedirs(EV, exist_ok=True)

# 1) Live DB checks
code, body = run(open(os.path.join(ROOT, 'tests/db/oq_db_checks.sql'), encoding='utf-8').read())
assert code < 300, body[:500]
db = json.loads(body)
json.dump(db, open(os.path.join(EV, 'db-results.json'), 'w'), indent=1, ensure_ascii=False)

items = {}  # at -> list of (layer, status, id, desc, detail)
def add(at, layer, status, ident, desc, detail):
    items.setdefault(at, []).append((layer, status, ident, desc, detail))

SKIP_CLASSES = ('DEFERRED', 'NO_TEST_ACCOUNT', 'NOT_IN_DEMO', 'PENDING_WAVE', 'OPEN')
def cls_skip(reason):
    # Station 2C-4b: map each known prefix to its own class. OPEN and later-wave reasons were previously labelled NOT_IN_DEMO.
    # Anything without a known prefix is UNCLASSIFIED and is rolled up as OPEN (never hidden as NOT_IN_DEMO).
    for c in SKIP_CLASSES:
        if reason.startswith(c): return c
    return 'UNCLASSIFIED'

for r in db:
    at, st = r['at_id'], r['status']
    detail = r['detail']
    if st == 'SKIPPED':
        add(at, 'DB', 'SKIP:' + cls_skip(detail.replace('SKIPPED: ', '')), r['check_code'], 'DB catalog check', detail)
    else:
        add(at, 'DB', 'PASS' if st == 'PASS' else 'FAIL', r['check_code'], 'DB catalog check', detail)

api = json.load(open(os.path.join(EV, 'api-results.json'), encoding='utf-8'))
for r in api:
    st = r['status']
    if st == 'SKIPPED':
        add(r['at'], 'API', 'SKIP:' + cls_skip(r['detail'] or r['desc']), r['id'], r['desc'], r['detail'])
    else:
        add(r['at'], 'API', st, r['id'], r['desc'], r['detail'])

e2e = json.load(open(os.path.join(EV, 'e2e-results.json'), encoding='utf-8'))
def walk(suite):
    for sp in suite.get('specs', []): yield sp
    for c in suite.get('suites', []): yield from walk(c)
for s in e2e['suites']:
    for sp in walk(s):
        at = sp['title'][:5]
        t = sp['tests'][0]
        res = t['results'][0]
        ann = res.get('annotations', [])
        fix = next((a['description'] for a in ann if a['type'] == 'fixme'), None)
        partial = next((a['description'] for a in ann if a['type'] == 'OQ_STATUS'), None)
        if res['status'] == 'passed':
            st = 'PARTIAL' if partial else 'PASS'
            add(at, 'E2E', st, sp['title'], 'browser test', partial or '')
        elif res['status'] == 'skipped':
            reason = fix or 'skipped'
            add(at, 'E2E', 'SKIP:' + cls_skip(reason), sp['title'], 'browser test (not executed)', reason[:160])
        else:
            add(at, 'E2E', 'FAIL', sp['title'], 'browser test', res['status'])

def roll(lst):
    st = [x[1] for x in lst]
    if any(s == 'FAIL' for s in st): return 'FAIL'
    # Owner decision (2026-12-28): deferred tests are a separate category, never merged into PARTIAL or SKIPPED.
    if any(s == 'SKIP:DEFERRED' for s in st): return 'DEFERRED'
    skips = [s for s in st if s.startswith('SKIP:')]
    passes = [s for s in st if s in ('PASS', 'PARTIAL')]
    if not skips and all(s == 'PASS' for s in st): return 'PASS'
    if passes: return 'PARTIAL'
    reasons = set(s[5:] for s in skips)
    if reasons == {'DEFERRED'}: return 'DEFERRED'
    if reasons & {'OPEN', 'UNCLASSIFIED'}: return 'OPEN'
    return 'SKIPPED (NO_TEST_ACCOUNT)' if 'NO_TEST_ACCOUNT' in reasons else 'PENDING_WAVE'

master = list(csv.DictReader(open(os.path.join(ROOT, 'docs/validation/OQ_AT01_34_MASTER.csv'), encoding='utf-8-sig')))
rollup = {}
for m in master:
    at = m['AT_ID']
    assert at in items, f'{at} has no evidence item'
    rollup[at] = {'status': roll(items[at]), 'phase9': m['Phase9_Baseline_Status'], 'priority': m['Priority_Risk'], 'module': m['Domain_Module'], 'items': items[at]}

counts = {}
for v in rollup.values(): counts[v['status']] = counts.get(v['status'], 0) + 1
n_items = {'DB': sum(1 for a in items for x in items[a] if x[0] == 'DB'), 'API': sum(1 for a in items for x in items[a] if x[0] == 'API'), 'E2E': sum(1 for a in items for x in items[a] if x[0] == 'E2E')}
json.dump({at: {k: v for k, v in d.items() if k != 'items'} for at, d in rollup.items()}, open(os.path.join(EV, 'summary.json'), 'w'), indent=1, ensure_ascii=False)

# Coverage map: keep history in phase9_status, write new roll-up to status
rows_out = []
for m in master:
    at = m['AT_ID']; v = rollup[at]
    ev_ids = '; '.join(sorted({x[2] for x in v['items'] if x[1] in ('PASS', 'PARTIAL', 'FAIL')}))[:400]
    rows_out.append({'at': at, 'area': v['module'], 'phase9_status': v['phase9'], 'status': v['status'],
                     'evidence': ev_ids or '(none executed)', 'gap_note': 'OQ run 2026-12-28; see docs/validation/OQ_BASELINE_RUN_2026-12-28.md'})
with open(os.path.join(ROOT, 'docs/architecture/AT_COVERAGE_MAP_STATION_1C.csv'), 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['at', 'area', 'phase9_status', 'status', 'evidence', 'gap_note'])
    w.writeheader(); w.writerows(rows_out)

stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
L = []
L.append('# OQ baseline run (AT-01 .. AT-34), SBDMA-LIMS-VAL-OQ-001 v1.0')
L.append('')
L.append(f'Run time: {stamp}. Project: SBDMA-LIMS (`fuibcbzujdhrbwrnkzxu`). Data: synthetic, DEMO/SIMULATED (DEC-07). Free plan (DEC-19).')
L.append('')
L.append('This is an automated baseline run. It is **not** the formal OQ execution: the OQ master still needs an executed/QA sign-off per row (`QA_SignOff` is empty). No lab or third-party sign-off is recorded here (DEC-49, MBS §20).')
L.append('')
L.append('## 1. Summary (per acceptance test, roll-up of all layers)')
L.append('')
L.append('| Status | Count |')
L.append('|---|---|')
for k in ['PASS', 'PARTIAL', 'PENDING_WAVE', 'OPEN', 'SKIPPED (NO_TEST_ACCOUNT)', 'DEFERRED', 'FAIL']:
    if k in counts: L.append(f'| {k} | {counts[k]} |')
L.append(f'| **Total** | **{len(rollup)}** |')
L.append('')
L.append('Owner decision (2026-12-28): DEFERRED (AT-14, AT-34) is reported as its own category. Their DB config check passes, but that is not a restore or portability test, so it does not make them PARTIAL.')
L.append('')
L.append(f'Evidence items: DB catalog checks {n_items["DB"]}, API checks {n_items["API"]}, browser tests {n_items["E2E"]}.')
L.append('')
L.append('Roll-up rule: FAIL if any item fails; DEFERRED if any item is deferred by decision (DEC-55) and not failed; PASS only if every item passes with no partial or skipped part; PARTIAL if some part passes and some part is skipped or partial; DEFERRED or SKIPPED if nothing passes (reason shown).')
L.append('')
L.append('## 2. Per-test results')
L.append('')
L.append('| AT | Module | Priority | Phase 9 baseline | OQ roll-up | DB | API | E2E |')
L.append('|---|---|---|---|---|---|---|---|')
for m in master:
    at = m['AT_ID']; v = rollup[at]
    def lay(name):
        xs = [x[1] for x in v['items'] if x[0] == name]
        if not xs: return '-'
        if any(x == 'FAIL' for x in xs): return 'FAIL'
        if all(x == 'PASS' for x in xs): return 'PASS'
        if all(x.startswith('SKIP:') for x in xs): return 'skip (' + ','.join(sorted({x[5:] for x in xs})) + ')'
        return 'mixed (' + ','.join(sorted(set(x if not x.startswith('SKIP:') else 'skip' for x in xs))) + ')'
    L.append(f"| {at} | {m['Domain_Module']} | {m['Priority_Risk']} | {m['Phase9_Baseline_Status']} | **{v['status']}** | {lay('DB')} | {lay('API')} | {lay('E2E')} |")
L.append('')
L.append('## 3. Evidence detail')
L.append('')
for m in master:
    at = m['AT_ID']; v = rollup[at]
    L.append(f'### {at} — {v["status"]}')
    for layer, st, ident, desc, detail in v['items']:
        L.append(f'- [{layer}] `{st}` {ident}: {desc}' + (f' — {detail}' if detail else ''))
    L.append('')
L.append('## 4. Not claimed by this run')
L.append('- No acceptance test is claimed PASS unless every item for it passed. NOT_IN_DEMO (DEC-37) and DEFERRED (DEC-55) tests are skipped by design.')
L.append('- Accounts for TECH_REVIEWER, AUTHORIZED_APPROVER, TRAINING_COORDINATOR, INSTRUMENT_OFFICER, AI_SERVICE and IT_INFRA_LEAD do not exist in the Demo; tests that need them are skipped (NO_TEST_ACCOUNT).')
L.append('- Test IDs for the 0014 database checks: T-DB-23..29. T-DB-22 stays AT-31. The OQ plan hook IDs T-DB-24, T-DB-25, T-DB-28 were written for the earlier numbering; see docs/validation/TEST_ID_MAPPING.md.')
L.append('- Restore test (AT-14) and portability PoC (AT-34) are DEFERRED with the backup work.')
L.append('- Evidence files: tests/evidence/oq-latest/ (db-results.json, api-results.json, e2e-results.json, summary.json, screenshots).')
# Station 1C writes its own file. The approved 2026-12-28 baseline (OQ_BASELINE_RUN_2026-12-28.md) is not overwritten.
open(os.path.join(ROOT, 'docs/validation/OQ_RUN_STATION_1C.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('counts', counts)
print('items', n_items)
