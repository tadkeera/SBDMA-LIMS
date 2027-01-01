"""Station 6B static check: every wf6 route RPC exists in live pg_proc, every p_* key it sends is a real parameter,
and every parameter without a DEFAULT is supplied. Read-only (catalog SELECT via tools/sb_query.py).
Usage: source /home/user/work/env_5c2.sh; python3 tests/w6-6b/verify_routes_vs_pg_proc.py
"""
import sys, json, re, glob, os
sys.path.insert(0, '/home/user/repo/tools')
from sb_query import run

ROOT = '/home/user/repo'
blocks = []
for f in glob.glob(os.path.join(ROOT, 'web/app/api/v1/wf6/**/route.ts'), recursive=True):
    for part in re.split(r'(?=export async function )', open(f, encoding='utf-8').read()):
        fns = set(re.findall(r'"(wf_[a-z_0-9]+|wf6_[a-z_0-9]+|w6_[a-z_0-9]+)"', part))
        keys = set(re.findall(r'\b(p_[a-z_0-9]+)\s*:', part))
        for fn in fns:
            blocks.append((os.path.relpath(f, ROOT), fn, keys))
fns = sorted(set(b[1] for b in blocks))
lst = ",".join("'%s'" % n for n in fns)
_, b = run(f"select p.proname, pg_get_function_arguments(p.oid) a from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ({lst});")
live_keys, required = {}, {}
for r in json.loads(b):
    live_keys.setdefault(r['proname'], set())  # a zero-argument function exists with no p_ parameters
    for part in (r['a'] or '').split(','):
        part = part.strip()
        if not part.startswith('p_'):
            continue
        name = part.split()[0]
        live_keys.setdefault(r['proname'], set()).add(name)
        if ' default ' not in part.lower() and ' = ' not in part:
            required.setdefault(r['proname'], set()).add(name)
problems = []
for path, fn, keys in blocks:
    if fn not in live_keys:
        problems.append((path, fn, 'FUNCTION_MISSING'))
        continue
    unknown = keys - live_keys[fn]
    if unknown:
        problems.append((path, fn, 'UNKNOWN_KEYS ' + ','.join(sorted(unknown))))
    missing = required.get(fn, set()) - keys
    if missing:
        problems.append((path, fn, 'REQUIRED_NOT_SENT ' + ','.join(sorted(missing))))
print(f"route_rpc_blocks={len(blocks)} distinct_functions={len(fns)} problems={len(problems)}")
for p in problems:
    print(p)
sys.exit(1 if problems else 0)
