"""Run one SQL file or string on the Supabase project through the Management API (token from env, never printed).
Usage: python3 tools/sb_query.py <file.sql>   |   python3 tools/sb_query.py -q "select 1"
"""
import json, os, sys, urllib.request, urllib.error
REF = "fuibcbzujdhrbwrnkzxu"  # project SBDMA-LIMS (not Lab-Calibration)
def run(sql):
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{REF}/database/query",
        data=json.dumps({"query": sql}).encode(),
        headers={"Authorization": "Bearer " + os.environ["SUPABASE_ACCESS_TOKEN"],
                 "Content-Type": "application/json", "User-Agent": "sbdma-agent/1.0"},
        method="POST")
    try:
        with urllib.request.urlopen(req, timeout=170) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()
if __name__ == "__main__":
    sql = sys.argv[2] if sys.argv[1] == "-q" else open(sys.argv[1], encoding="utf-8").read()
    code, body = run(sql)
    print("HTTP", code)
    print(body[:4000])
    sys.exit(0 if code < 300 else 1)
