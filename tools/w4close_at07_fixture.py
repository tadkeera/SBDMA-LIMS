"""Wave 4 close, AT-07 browser proof fixture (DEC-91). SIMULATED rows only, never deleted (DEC-09). Create-only.
Usage: python3 tools/w4close_at07_fixture.py create <tag>
  tag must match SIMULATED-W4CLOSE-AT07-<stamp>. Creates one SIMULATED specification version with a BETWEEN limit 10..20
  on DEMO-TST-ASSAY, and two In_Testing samples: A (the browser FAIL case, value 25) and B (PASS control, value 15).
  Each sample has an assignment to demo.analyst on that spec version and a Running run. Result entry is done in the browser.
Requires SUPABASE_ACCESS_TOKEN in the environment (source /home/user/work/load_tokens.sh). The token is never read here."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sb_query import run

CREATE = """
create or replace function public.w4close_at07_create(p_tag text) returns jsonb language plpgsql as $$
declare v_td uuid; v_unit uuid; v_an uuid; sp uuid; sv uuid; s uuid; a uuid; r uuid; k text; out jsonb := '{}'::jsonb;
begin
  select id, unit_id into v_td, v_unit from public.test_definitions where code = 'DEMO-TST-ASSAY';
  select id into v_an from public.users where username = 'demo.analyst';
  insert into public.specifications (code, source_standard, scope, is_active) values (p_tag, 'SIMULATED', 'SIMULATED W4CLOSE AT-07', true) returning id into sp;
  insert into public.specification_versions (specification_id, version_label, effective_from, approved_by, version)
    values (sp, p_tag, current_date, 'SIMULATED-W4CLOSE', 1) returning id into sv;
  insert into public.specification_limits (spec_version_id, parameter, comparator, lower, upper, unit_id)
    values (sv, 'DEMO-TST-ASSAY', 'BETWEEN', 10, 20, v_unit);
  foreach k in array array['A', 'B'] loop
    insert into public.samples (sample_no, type, status) values (p_tag || '-' || k, 'SIMULATED', 'In_Testing') returning id into s;
    insert into public.test_assignments (sample_id, test_id, analyst_id, spec_version_id) values (s, v_td, v_an, sv) returning id into a;
    insert into public.test_runs (assignment_id, status, run_no) values (a, 'Running', 1) returning id into r;
    out := out || jsonb_build_object(k, jsonb_build_object('sample_no', p_tag || '-' || k, 'sample_id', s, 'assignment_id', a, 'run_id', r));
  end loop;
  return out || jsonb_build_object('test_definition_id', v_td, 'unit_id', v_unit, 'spec_version_id', sv);
end $$;
create temp table if not exists w4close_at07_out (j jsonb) on commit preserve rows;
delete from w4close_at07_out;
insert into w4close_at07_out select public.w4close_at07_create('__TAG__');
drop function public.w4close_at07_create(text);
select j from w4close_at07_out;
"""

def main():
    if len(sys.argv) != 3 or sys.argv[1] != "create":
        sys.exit("usage: create <tag>")
    tag = sys.argv[2]
    if not re.fullmatch(r"SIMULATED-W4CLOSE-AT07-[0-9A-Z-]{6,40}", tag):
        sys.exit("refused: tag must start with SIMULATED-W4CLOSE-AT07-")
    code, body = run(CREATE.replace("__TAG__", tag))
    if code >= 300:
        print(json.dumps({"error": "sql_failed", "http": code, "detail": body[:300]}))
        sys.exit(1)
    print(json.dumps(json.loads(body)[-1]["j"]))

if __name__ == "__main__":
    main()
