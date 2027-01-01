# Station 6C-1: read-only reconciliation of the 0049 functions and triggers (live vs repo). Only SELECT statements.
import glob, json, re, sys, datetime
sys.path.insert(0, '/home/user/repo/tools')
from sb_query import run

repo_sql = open(glob.glob('/home/user/repo/supabase/migrations/0049*.sql')[0], encoding='utf-8').read()

def norm(s):
    return re.sub(r'\s+', ' ', s).strip()

def body_of(defn):
    m = re.search(r'AS (\$[A-Za-z_]*\$)', defn)
    if not m:
        return None
    tag = m.group(1)
    start = m.end()
    end = defn.find(tag, start)
    return defn[start:end] if end > 0 else None

lines = [f"RECONCILE 0049 (live vs repo) | read-only SELECT | utc {datetime.datetime.now(datetime.timezone.utc).isoformat()}"]
# Names come from the repo file (no string interpolation from the DB).
names = sorted(set(re.findall(r'create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(', repo_sql, re.I)))
names = [n for n in names if n in ('w6_forbid_self_approval_change', 'w6_forbid_self_approval_test', 'wf6_ai_output_gate', 'wf6_offline_operation_gate')]
quoted = ",".join("'%s'" % n for n in names)
c, b = run(f"select p.proname, pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ({quoted}) order by 1;")
if not b.strip().startswith('['):
    raise SystemExit('query failed: ' + b[:200])
rows = json.loads(b)
ok = 0
for r in rows:
    body = body_of(r['d'])
    match = body is not None and norm(body) in norm(repo_sql)
    ok += match
    lines.append(f"FUNC {r['proname']:<34} body_match_repo_0049={match}")
lines.append(f"FUNC_COUNT_REPO_0049 {len(names)} LIVE {len(rows)}")
c, b = run("select t.tgname, c.relname, t.tgenabled from pg_trigger t join pg_class c on c.oid=t.tgrelid where not t.tgisinternal and t.tgname in ('trg_w6_sod_change_control','trg_w6_sod_validation_test') order by 1;")
for t in json.loads(b):
    lines.append(f"TRIGGER {t['tgname']} on {t['relname']} enabled={t['tgenabled']}")
ok_all = ok == len(names) == len(rows)
lines.append(f"RESULT {'PASS' if ok_all else 'FAIL'}")
out = '\n'.join(lines) + '\n'
open('/home/user/repo/tests/evidence/w6-6c1/reconcile_0049.log', 'w', encoding='utf-8').write(out)
print(out)
