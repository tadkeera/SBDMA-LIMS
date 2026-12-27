-- 0003 deny-by-default access (Phase 6, MBS §11, ADR-003)
-- Row Level Security is ON for every public table and NO policy is granted yet.
-- The browser (anon / authenticated roles) therefore cannot read or write any table.
-- Server code uses the service role after authorization checks in the application (Phase 7).
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Private file bucket for Demo files (ADR-004). No public read; access is granted per request in the app.
insert into storage.buckets (id, name, public)
values ('sbdma-files', 'sbdma-files', false)
on conflict (id) do update set public = false;
