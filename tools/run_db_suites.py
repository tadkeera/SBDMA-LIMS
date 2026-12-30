"""Runs the DB suites on the live project and prints a summary (Wave 2 Station 2B). Reads only through the Management API.
Usage: source /home/user/work/load_tokens.sh; python3 tools/run_db_suites.py [out.json]
Each file is sent as one query; the last result set is taken, as in tools/oq_report.py."""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from sb_query import run
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
def rows_of(path):
    code, body = run(open(os.path.join(ROOT, path), encoding="utf-8").read())
    if code >= 300: return code, [{"error": body[:300]}]
    try:
        data = json.loads(body)
        return code, data if isinstance(data, list) else []
    except Exception:
        return code, [{"raw": body[:300]}]
out = {}
for key, path in [("rls", "tests/db/rls_tests.sql"), ("integrity_and_wave1", "tests/db/integrity_tests.sql"),
                  ("wave2", "tests/db/wave2_tests.sql"),
                  ("station2c", "tests/db/station2c_tests.sql"),
                  ("oq_db_checks", "tests/db/oq_db_checks.sql")]:
    code, rows = rows_of(path)
    out[key] = {"http": code, "rows": rows}
    flat = [r for r in rows if isinstance(r, dict)]
    npass = sum(1 for r in flat if r.get("passed") is True or r.get("status") == "PASS" or r.get("result") == "PASS")
    nfail = sum(1 for r in flat if r.get("passed") is False or r.get("status") == "FAIL" or r.get("result") == "FAIL")
    print(f"{key}: http={code} rows={len(rows)} pass={npass} fail={nfail}")
    for r in flat:
        if r.get("passed") is False or r.get("status") == "FAIL" or r.get("result") == "FAIL" or "error" in r:
            print("   FAIL:", json.dumps(r, ensure_ascii=False)[:400])
if len(sys.argv) > 1:
    json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
