"""Runs the DB suites on the live project and prints a summary (Wave 2 Station 2B; updated Station 2C-4b).
Reads only through the Management API.
Usage: source /home/user/work/load_tokens.sh; python3 tools/run_db_suites.py [out.json]
Each file is sent as one query; the last result set is taken, as in tools/oq_report.py.

Harness lifecycle (Station 2C-4b): the test-only routines are created by the suite files, called, and DROPPED in the same run
(finally block). Nothing is left in the live database. The OQ catalog checks run AFTER the drop, so the exposed-routine check
(AT-33 no_exposed_test_functions) sees the clean state.
"""
import sys, json, os, re
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from sb_query import run
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

def read(path):
    return open(os.path.join(ROOT, path), encoding="utf-8").read()

def rows_of(path, call=None):
    code, body = run(read(path))
    if call:  # file only defines the routine; the call is a separate query
        code, body = run(call)
    if code >= 300: return code, [{"error": body[:300]}]
    try:
        data = json.loads(body)
        return code, data if isinstance(data, list) else []
    except Exception:
        return code, [{"raw": body[:300]}]

# Every routine the test files define (product routines are never in these files; checked in Station 2C-4b).
HARNESS = sorted({m for p in os.listdir(os.path.join(ROOT, "tests/db")) if p.endswith("_tests.sql")
                  for m in re.findall(r"create or replace function public\.([a-z0-9_]+)", read(os.path.join("tests/db", p)))})

def drop_harness():
    names = ", ".join("'" + n + "'" for n in HARNESS)
    sql = ("do $$ declare r record; begin for r in select oid::regprocedure as p from pg_proc "
           f"where pronamespace = 'public'::regnamespace and proname in ({names}) loop execute 'drop function ' || r.p; end loop; end $$;")
    code, body = run(sql)
    return code, body

out = {}
# Install-only: the wave 1 helpers and run_wave1_db_tests() (called from integrity_tests.sql).
code, body = run(read("tests/db/wave1_tests.sql"))
out["install_wave1"] = {"http": code, "body": body[:200]}
print(f"install_wave1: http={code}")
try:
    for key, path in [("rls", "tests/db/rls_tests.sql"), ("integrity_and_wave1", "tests/db/integrity_tests.sql"),
                      ("wave2", "tests/db/wave2_tests.sql"), ("station2c", "tests/db/station2c_tests.sql"),
                      ("station2c2", "tests/db/station2c2_tests.sql"), ("station2c3", "tests/db/station2c3_tests.sql"),
                      ("station2c4b", "tests/db/station2c4b_tests.sql"),
                      ("station3a", "tests/db/station3a_tests.sql"), ("station3c1", "tests/db/station3c1_tests.sql"),
                      ("station3c3", "tests/db/station3c3_tests.sql"), ("station3c2", "tests/db/station3c2_tests.sql"), ("station3c4", "tests/db/station3c4_tests.sql"), ("station3c5", "tests/db/station3c5_tests.sql"), ("w3close", "tests/db/w3close_tests.sql"), ("station5a", "tests/db/station5a_tests.sql"), ("station5b", "tests/db/station5b_tests.sql"), ("station5c3", "tests/db/station5c3_tests.sql"), ("station4a", "tests/db/station4a_tests.sql"), ("station4c2", "tests/db/station4c2_tests.sql"), ("station6a", "tests/db/station6a_tests.sql"), ("station6a_m20_m18", "tests/db/station6a_m20_m18_tests.sql"), ("station6a_m21", "tests/db/station6a_m21_tests.sql")]:
        call = f"select * from public.run_{key}_db_tests();" if key in ("station2c3", "station2c4b", "station3a", "station3c1", "station3c3", "station3c2", "station3c4", "station3c5", "w3close", "station4a", "station4c2", "station5a", "station5b", "station5c3", "station6a", "station6a_m20_m18", "station6a_m21") else None
        code, rows = rows_of(path, call)
        out[key] = {"http": code, "rows": rows}
        flat = [r for r in rows if isinstance(r, dict)]
        npass = sum(1 for r in flat if r.get("passed") is True or r.get("status") == "PASS" or r.get("result") == "PASS")
        nfail = sum(1 for r in flat if r.get("passed") is False or r.get("status") == "FAIL" or r.get("result") == "FAIL")
        print(f"{key}: http={code} rows={len(rows)} pass={npass} fail={nfail}")
        for r in flat:
            if r.get("passed") is False or r.get("status") == "FAIL" or r.get("result") == "FAIL" or "error" in r:
                print("   FAIL:", json.dumps(r, ensure_ascii=False)[:400])
finally:
    dcode, dbody = drop_harness()
    out["harness_drop"] = {"http": dcode, "names": HARNESS}
    print(f"harness_drop: http={dcode} routines={len(HARNESS)}")

code, rows = rows_of("tests/db/oq_db_checks.sql")
out["oq_db_checks"] = {"http": code, "rows": rows}
flat = [r for r in rows if isinstance(r, dict)]
npass = sum(1 for r in flat if r.get("status") == "PASS")
nfail = sum(1 for r in flat if r.get("status") == "FAIL")
print(f"oq_db_checks: http={code} rows={len(rows)} pass={npass} fail={nfail}")
if len(sys.argv) > 1:
    json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
