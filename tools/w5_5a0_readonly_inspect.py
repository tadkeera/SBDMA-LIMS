"""Wave 5 station 5A-0: READ-ONLY schema inspection (SELECT only). No DDL, no DML.
Runs through tools/sb_query.py (same as other evidence tools). Writes tests/evidence/w5-5a0/db_readonly_inspection.json."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sb_query import run

QUERIES = {
 "tables_rls": "select c.relname as t, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' order by 1;",
 "grants_anon_auth_on_w5_area": "select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) privs from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and table_name in ('users','user_roles','roles','role_permissions','permissions','departments','sites','locations','workflow_definitions','workflow_instances','workflow_tasks','documents','training_records','training_courses','notifications','import_batches','system_settings','audit_events','policy_exceptions','wave4_controls','validation_documents','validation_evidence') group by 1,2 order by 2,1;",
 "audit_events_policies": "select policyname, cmd, roles::text, qual from pg_policies where schemaname='public' and tablename='audit_events';",
 "system_settings_locked": "select setting_key, is_locked_baseline from system_settings order by 1;",
 "absent_candidate_tables": "select n from (values ('backup_runs'),('backup_restore_tests'),('feature_flags'),('document_versions'),('document_reviews'),('sop_assignments'),('import_jobs'),('export_jobs'),('user_sessions'),('login_history'),('security_settings'),('monitoring_snapshots')) t(n) where not exists (select 1 from information_schema.tables where table_schema='public' and table_name=n);",
 "public_function_count": "select count(distinct proname) n from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public';",
}

def main():
    out = {"station": "5A-0", "mode": "READ-ONLY (SELECT only)", "results": {}}
    for k, sql in QUERIES.items():
        code, body = run(sql)
        out["results"][k] = {"http": code, "rows": json.loads(body) if code < 300 else body[:300]}
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests", "evidence", "w5-5a0"), exist_ok=True)
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests", "evidence", "w5-5a0", "db_readonly_inspection.json")
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("written", os.path.normpath(path), {k: v["http"] for k, v in out["results"].items()})

if __name__ == "__main__":
    main()
