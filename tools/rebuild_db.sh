#!/usr/bin/env bash
# Rebuild the SBDMA-LIMS Supabase public schema from the repo migrations (DEMO / synthetic only).
# Uses SUPABASE_ACCESS_TOKEN from the environment. Stops at the first failing migration.
set -euo pipefail
cd "$(dirname "$0")/.."
RESET="drop schema public cascade; create schema public; grant usage on schema public to anon, authenticated, service_role; grant all on schema public to service_role; alter default privileges in schema public grant all on tables to service_role; alter default privileges in schema public grant all on sequences to service_role; alter default privileges in schema public grant all on functions to service_role; delete from supabase_migrations.schema_migrations where version like '202612270000%';"
python3 tools/sb_query.py -q "$RESET" >/dev/null
i=0
for f in supabase/migrations/*.sql; do
  i=$((i+1))
  v=$(printf "202612270000%02d" "$i")
  python3 tools/sb_query.py "$f" >/dev/null || { echo "FAILED: $f"; exit 1; }
  python3 tools/sb_query.py -q "insert into supabase_migrations.schema_migrations (version, name) values ('$v', '$(basename "$f" .sql)') on conflict do nothing" >/dev/null
  echo "applied $(basename "$f")"
done
