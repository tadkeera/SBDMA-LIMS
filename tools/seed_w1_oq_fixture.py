"""Idempotent OQ fixture for Wave 1 mutating tests (Station 1C).
Inserts ONE storage location tagged SIMULATED, because the app has no write path for locations yet and
receive, move and handover need a location id. Nothing else is written. Re-running changes nothing.
Usage: source /home/user/work/load_tokens.sh; python3 tools/seed_w1_oq_fixture.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sb_query import run

SQL = """
insert into public.locations (site_id, code, type, conditions)
select s.id, 'OQ-W1-LOC-01', 'SIMULATED', 'SIMULATED: ambient storage for OQ tests'
from public.sites s
where not exists (select 1 from public.locations l where l.code = 'OQ-W1-LOC-01')
order by s.code limit 1;
select id::text, code, type from public.locations where code = 'OQ-W1-LOC-01';
"""
if __name__ == "__main__":
    code, body = run(SQL)
    print("HTTP", code)
    print(body[:500])
    sys.exit(0 if code < 300 else 1)
