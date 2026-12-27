-- Integrity and permission tests for Phase 6 (IDs follow DEC-17: T-<REQ>-nn; here T-DB-nn)
-- Run as one statement; returns one row per test. Test rows left behind are labelled TEST-.
create or replace function public.run_db_integrity_tests()
returns table(test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare ok boolean; msg text; n int; v int;
begin
  -- T-DB-01 unique business number (sample_no)
  ok := false;
  begin
    insert into public.samples (sample_no, status) values ('DEMO-S-0001', 'received');
  exception when unique_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-01', 'duplicate sample_no is rejected', ok, coalesce(msg, 'unique_violation');

  -- T-DB-02 foreign key enforced
  ok := false; msg := null;
  begin
    insert into public.samples (sample_no, request_id, status)
    values ('TEST-FK-' || substr(gen_random_uuid()::text, 1, 8), gen_random_uuid(), 'received');
  exception when foreign_key_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-02', 'sample with unknown request_id is rejected', ok, coalesce(msg, 'foreign_key_violation');

  -- T-DB-03 non-negative quantity
  ok := false; msg := null;
  begin
    insert into public.inventory_transactions (quantity) values (-1);
  exception when check_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-03', 'negative inventory quantity is rejected', ok, coalesce(msg, 'check_violation');

  -- T-DB-04 batch expiry must not precede manufacture
  ok := false; msg := null;
  begin
    insert into public.batches (batch_no, mfg_date, expiry_date) values ('TEST-B-' || substr(gen_random_uuid()::text,1,8), date '2028-01-01', date '2027-01-01');
  exception when check_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-04', 'batch expiry before manufacture is rejected', ok, coalesce(msg, 'check_violation');

  -- T-DB-05 append-only audit: update and delete are blocked (the test row itself stays as evidence)
  insert into public.audit_events (actor, action, entity, reason, occurred_at)
  values ('TEST-DB-05', 'integrity-test', 'audit_events', 'TEST-DB-05 append-only check', now());
  ok := false; msg := null;
  begin
    update public.audit_events set reason = 'changed' where reason = 'TEST-DB-05 append-only check';
  exception when check_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-05', 'audit_events UPDATE is blocked', ok, coalesce(msg, 'check_violation');
  ok := false; msg := null;
  begin
    delete from public.audit_events where reason = 'TEST-DB-05 append-only check';
  exception when check_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-05b', 'audit_events DELETE is blocked', ok, coalesce(msg, 'check_violation');

  -- T-DB-06 idempotency key is unique on the sync queue
  ok := false; msg := null;
  begin
    insert into public.sync_queue_items (idempotency_key, operation, status) values ('TEST-IDEM-1', 'create', 'queued');
    insert into public.sync_queue_items (idempotency_key, operation, status) values ('TEST-IDEM-1', 'create', 'queued');
  exception when unique_violation then ok := true; when others then msg := sqlerrm; end;
  delete from public.sync_queue_items where idempotency_key = 'TEST-IDEM-1';
  return query select 'T-DB-06', 'duplicate idempotency_key is rejected', ok, coalesce(msg, 'unique_violation');

  -- T-DB-07 optimistic locking: update bumps version
  insert into public.requesters (code, name) values ('TEST-VER-' || substr(gen_random_uuid()::text,1,8), 'TEST version') returning version into v;
  update public.requesters set name = 'TEST version 2' where name = 'TEST version' returning version into v;
  return query select 'T-DB-07', 'update increments version (optimistic lock)', v = 2, 'version=' || coalesce(v::text, 'null');
  delete from public.requesters where name = 'TEST version 2';

  -- T-DB-08 RLS enabled on every public table
  select count(*) into n from pg_tables t join pg_class c on c.relname = t.tablename
   join pg_namespace ns on ns.oid = c.relnamespace and ns.nspname = 'public'
  where t.schemaname = 'public' and not c.relrowsecurity;
  return query select 'T-DB-08', 'RLS enabled on all public tables', n = 0, 'tables without RLS=' || n;

  -- T-DB-09 anon and authenticated have no table privileges
  n := 0;
  select count(*) into n from information_schema.table_privileges
   where table_schema = 'public' and grantee in ('anon', 'authenticated');
  return query select 'T-DB-09', 'anon / authenticated have no table grants', n = 0, 'grants=' || n;

  -- T-DB-10 storage bucket is private
  select count(*) into n from storage.buckets where id = 'sbdma-files' and public = false;
  return query select 'T-DB-10', 'sbdma-files bucket exists and is private', n = 1, 'matches=' || n;

  -- T-DB-11 no table without primary key
  select count(*) into n from information_schema.tables t
  where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
    and not exists (select 1 from information_schema.table_constraints c
                    where c.table_schema = 'public' and c.table_name = t.table_name and c.constraint_type = 'PRIMARY KEY');
  return query select 'T-DB-11', 'every public table has a primary key', n = 0, 'without PK=' || n;

  -- T-DB-12 seed present and labelled SIMULATED
  select count(*) into n from public.organizations where code = 'DEMO-ORG' and name_en like '%SIMULATED%';
  return query select 'T-DB-12', 'demo organization present and labelled SIMULATED', n = 1, 'matches=' || n;
end $$;

select * from public.run_db_integrity_tests();
