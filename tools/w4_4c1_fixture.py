"""Station 4C-1 fixtures (DEC-09: SIMULATED rows only, never deleted). Superuser SQL through the Management API.
Usage:  python3 tools/w4_4c1_fixture.py create <tag>                       -> prints sample/assignment/run ids as JSON
        python3 tools/w4_4c1_fixture.py oos <sample> <result> <prior>     -> opens one OOS case (AT-07 gate setup)
Samples: A = full review flow and AT-10 amendment (analyst results); B = OOS gate (analyst results);
C = self-review refusal (results recorded by the technical reviewer, who is then refused as reviewer).
The helper function is created, called and dropped in one query. Ids are validated; the token is never read here.
Requires SUPABASE_ACCESS_TOKEN in the environment (source /home/user/work/load_tokens.sh)."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sb_query import run

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
CREATE = """
create or replace function public.w4_4c1_create(p_tag text) returns jsonb language plpgsql as $$
declare v_td uuid; v_unit uuid; v_an uuid; v_tech uuid; s uuid; a uuid; r uuid; k text; out jsonb := '{}'::jsonb;
begin
  select id, unit_id into v_td, v_unit from public.test_definitions where code = 'DEMO-TST-ASSAY';
  select id into v_an from public.users where username = 'demo.analyst';
  select id into v_tech from public.users where username = 'test.tech-reviewer';
  foreach k in array array['A', 'B', 'C'] loop
    insert into public.samples (sample_no, type, status) values (p_tag || '-' || k, 'SIMULATED', 'In_Testing') returning id into s;
    insert into public.test_assignments (sample_id, test_id, analyst_id)
      values (s, v_td, case when k = 'C' then v_tech else v_an end) returning id into a;
    insert into public.test_runs (assignment_id, status, run_no) values (a, 'Running', 1) returning id into r;
    out := out || jsonb_build_object(k, jsonb_build_object('sample_id', s, 'assignment_id', a, 'run_id', r));
  end loop;
  return out || jsonb_build_object('test_definition_id', v_td, 'unit_id', v_unit);
end $$;
create temp table if not exists w4_4c1_out (j jsonb) on commit preserve rows;
delete from w4_4c1_out;
insert into w4_4c1_out select public.w4_4c1_create('__TAG__');
drop function public.w4_4c1_create(text);
select j from w4_4c1_out;
"""
OOS = """
create or replace function public.w4_4c1_oos(p_sample uuid, p_result uuid, p_prior text) returns jsonb language plpgsql as $$
declare q uuid; o uuid; a uuid;
begin
  select run.assignment_id into a from public.test_results r join public.test_runs run on run.id = r.run_id where r.id = p_result;
  insert into public.quality_events (type, sample_id, assignment_id, severity, status) values ('OOS', p_sample, a, null, 'Open') returning id into q;
  insert into public.oos_cases (quality_event_id, result_id, phase, prior_sample_status) values (q, p_result, 'Phase_I', p_prior) returning id into o;
  return jsonb_build_object('quality_event_id', q, 'oos_case_id', o);
end $$;
create temp table if not exists w4_4c1_out (j jsonb) on commit preserve rows;
delete from w4_4c1_out;
insert into w4_4c1_out select public.w4_4c1_oos('__S__', '__R__', '__P__');
drop function public.w4_4c1_oos(uuid, uuid, text);
select j from w4_4c1_out;
"""

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "create":
        tag = sys.argv[2]
        if not re.fullmatch(r"SIMULATED-4C[12]-[0-9A-Z-]{6,40}", tag):
            sys.exit("refused: tag must start with SIMULATED-4C1- or SIMULATED-4C2-")
        sql = CREATE.replace("__TAG__", tag)
    elif mode == "oos":
        s, r, prior = sys.argv[2], sys.argv[3], sys.argv[4]
        if not (UUID.match(s) and UUID.match(r)) or prior not in ("In_Testing", "Approved", "Under_QA_Review"):
            sys.exit("refused: bad arguments")
        sql = OOS.replace("__S__", s).replace("__R__", r).replace("__P__", prior)
    else:
        sys.exit("usage: create <tag> | oos <sample> <result> <prior>")
    code, body = run(sql)
    if code >= 300:
        print(json.dumps({"error": "sql_failed", "http": code, "detail": body[:300]}))
        sys.exit(1)
    rows = json.loads(body)
    print(json.dumps(rows[-1]["j"]))

if __name__ == "__main__":
    main()
