"""F5 classifier: text columns with enum-like names (COLUMN_REVIEW_PLAN F5). Reads the live schema, writes the CSV.
Rules are name-based. A column is enum-like if it ends with _type, _code, _class, _category, _level, _scope,
_mode, _status (not the bare 'status', which F4 handled), or is in EXACT. Decisions:
  REFERENCE       configurable code table (MBS names a *_codes table, values are owner/lab configured)
  CHECK_PENDING   value list needed before CHECK (lab/owner); no CHECK added without a list
Usage: python3 tools/f5_classify.py
"""
import csv, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from sb_query import run

EXACT = {"action", "classification", "comparator", "decision", "disposition", "dimension", "dosage_form",
         "environment", "offline_mode", "operation", "outcome", "phase", "qualifier", "rating", "role",
         "severity", "scope", "type", "data_class"}
SUFFIX = ("_type", "_code", "_class", "_category", "_level", "_scope", "_mode", "_status")
F3_DONE = {("test_definitions", "result_type"), ("result_list_values", "value_code")}  # migration 0011
REFERENCE_TABLES = {"custody_condition_codes", "custody_events"}  # MBS: configurable codes table
MBS = open("/home/user/work/text/SBDMA-LIMS_Master_Build_Specification_V1.1-1.docx.txt", encoding="utf-8").read()

def is_enum(name):
    return name in EXACT or name.endswith(SUFFIX)

def main():
    code, body = run("""select c.table_name, c.column_name,
      (xpath('/row/n/text()', query_to_xml('select count(*) as n from public.'||quote_ident(c.table_name), false, true, '')))[1]::text::int as rows
      from information_schema.columns c
      where c.table_schema='public' and c.data_type='text' and c.column_name <> 'status' and c.column_name not like '%\\_id'
      order by 1,2""")
    if code >= 300:
        sys.exit("query failed: " + body[:300])
    # run() prints nothing; body is the JSON response array
    rows = json.loads(body)
    out = []
    for r in rows:
        t, c, n = r["table_name"], r["column_name"], int(r["rows"])
        if not is_enum(c):
            continue
        mbs_hits = len(re.findall(r"\b" + re.escape(c) + r"\b", MBS))
        if (t, c) in F3_DONE:
            decision = "DONE_F3"
        elif t in REFERENCE_TABLES or c == "condition_code":
            decision = "REFERENCE"
        else:
            decision = "CHECK_PENDING"
        out.append([t, c, n, mbs_hits, decision])
    path = "/home/user/repo/docs/architecture/F5_ENUM_CLASSIFICATION.csv"
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["table", "column", "rows_in_demo", "mbs_mentions", "decision"])
        w.writerows(out)
    print("classified", len(out), "->", path)

if __name__ == "__main__":
    main()
