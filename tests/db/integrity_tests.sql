-- Integrity and permission tests for Phase 6 (IDs follow DEC-17: T-<REQ>-nn; here T-DB-nn)
-- Run as one statement; returns one row per test. Test rows left behind are labelled TEST-.
create or replace function public.run_db_integrity_tests()
returns table(test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare ok boolean; msg text; n int; m int; v int;
begin
  -- T-DB-01 unique business number (sample_no)
  ok := false;
  begin
    insert into public.samples (sample_no, status) values ('DEMO-S-0001', 'Received');
  exception when unique_violation then ok := true; when others then msg := sqlerrm; end;
  return query select 'T-DB-01', 'duplicate sample_no is rejected', ok, coalesce(msg, 'unique_violation');

  -- T-DB-02 foreign key enforced
  ok := false; msg := null;
  begin
    insert into public.samples (sample_no, request_id, status)
    values ('TEST-FK-' || substr(gen_random_uuid()::text, 1, 8), gen_random_uuid(), 'Received');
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

  -- T-DB-09 anon has no table privileges; authenticated has SELECT only on the Phase 7 allow-list (migration 0007)
  select count(*) into n from information_schema.table_privileges
   where table_schema = 'public' and grantee = 'anon';
  -- Allow-list: the 21 Phase 7 tables (migration 0007) plus 19 Wave 1 read tables added by migration 0017
  -- (RLS enabled with view-permission policies; requesters blinded for ANALYST). Owner approved conditionally (uploads/Good progress o.txt);
  -- the condition (security verification, 0018 and 0019) was met in Station 1C. Recorded in DEC-66.
  select count(*) into m from information_schema.table_privileges
   where table_schema = 'public' and grantee = 'authenticated'
     and not (privilege_type = 'SELECT' and table_name in ('users','user_roles','roles','permissions',
       'role_permissions','samples','test_requests','products','audit_events','notifications','documents',
       'workflow_definitions','workflow_instances','workflow_tasks','deviations','quality_events','capa_actions',
       'instruments','test_runs','certificates','test_results',
       'custody_events','custody_acknowledgements','sample_movements','sample_containers','sample_aliquots',
       'test_assignments','locations','sites','requesters','departments','batches','units_of_measure',
       'custody_condition_codes','sync_devices','oos_cases','analyst_capacity_snapshots',
       'resource_status_snapshots','bottleneck_observations','calculation_versions'));
  return query select 'T-DB-09', 'anon has no table grants; authenticated SELECT-only on allow-list (40 tables: 21 Phase 7 + 19 Wave 1 read paths, 0017)', n = 0 and m = 0,
    'anon=' || n || ' authenticated_outside_allowlist=' || m;

  -- T-DB-10 storage bucket is private
  select count(*) into n from storage.buckets where id = 'sbdma-files' and public = false;
  return query select 'T-DB-10', 'sbdma-files bucket exists and is private', n = 1, 'matches=' || n;

  -- T-DB-11 no table without primary key
  select count(*) into n from information_schema.tables t
  where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
    and not exists (select 1 from information_schema.table_constraints c
                    where c.table_schema = 'public' and c.table_name = t.table_name and c.constraint_type = 'PRIMARY KEY');
  return query select 'T-DB-11', 'every public table has a primary key', n = 0, 'without PK=' || n;


  -- T-DB-13 C-11: chain_of_custody_events is a view over custody_events (DEC-31)
  select count(*) into n from information_schema.views where table_schema = 'public' and table_name = 'chain_of_custody_events';
  return query select 'T-DB-13', 'chain_of_custody_events is a view (C-11 resolved)', n = 1, 'views=' || n;

  -- T-RBAC-01..06 approved RBAC baseline (DEC: RBAC approved; MBS §10 matrix + role table)
  select count(*) into n from public.roles;
  return query select 'T-RBAC-01', '13 roles present', n = 13, 'roles=' || n;
  select count(*) into n from public.permissions;
  return query select 'T-RBAC-02', '9 permission actions present', n = 9, 'permissions=' || n;
  -- T-RBAC-03 separation of duties: an admin right never comes with an UNCONDITIONAL approval right.
  -- Matrix rule (MBS §10): approval for managers and admins only under a separate, scoped delegation.
  select count(*) into n from (
    select rp.role_id from public.role_permissions rp join public.permissions p on p.id = rp.permission_id
    group by rp.role_id having bool_or(p.code = 'admin')
       and bool_or(p.code = 'approve_sign' and coalesce(rp.scope_note, '') not ilike '%delegat%')) x;
  return query select 'T-RBAC-03', 'admin + approval only with delegation (separation of duties)', n = 0, 'unconditional violations=' || n;
  -- T-RBAC-07 every approve_sign grant is conditional on a delegation
  select count(*) into n from public.role_permissions rp join public.permissions p on p.id = rp.permission_id
   where p.code = 'approve_sign' and coalesce(rp.scope_note, '') not ilike '%delegat%';
  return query select 'T-RBAC-07', 'every approve_sign grant is conditional on delegation', n = 0, 'unconditional approve grants=' || n;
  select count(*) into n from public.role_permissions rp join public.permissions p on p.id = rp.permission_id
   join public.roles r on r.id = rp.role_id where r.code = 'SUPER_ADMIN' and p.code = 'approve_sign';
  return query select 'T-RBAC-04', 'Super Administrator has no approve_sign', n = 0, 'grants=' || n;
  select count(*) into n from public.role_permissions rp join public.permissions p on p.id = rp.permission_id
   join public.roles r on r.id = rp.role_id where r.code = 'AI_SERVICE' and p.code <> 'view';
  return query select 'T-RBAC-05', 'AI service identity can only view', n = 0, 'non-view grants=' || n;
  select count(*) into n from public.roles r where not exists (select 1 from public.role_permissions rp where rp.role_id = r.id);
  return query select 'T-RBAC-06', 'every role has at least one permission', n = 0, 'roles without permission=' || n;

  -- T-SEC-01 authenticated role without a session sees no samples (RLS: no session, no rows)
  perform set_config('request.jwt.claims', '', true);
  set role authenticated;
  select count(*) into n from public.samples;
  reset role;
  return query select 'T-SEC-01', 'authenticated role without a session reads 0 samples', n = 0, 'rows=' || n;

  -- T-SEC-02 anon role cannot write roles
  ok := false; msg := null;
  set role anon;
  begin
    insert into public.roles (code, name) values ('TEST-ANON', 'x');
    msg := 'insert succeeded';
  exception when insufficient_privilege then ok := true; msg := sqlerrm;
  when others then msg := sqlerrm;
  end;
  reset role;
  return query select 'T-SEC-02', 'anon role cannot insert into roles', ok, msg;

  -- T-DB-14..16 column review F1 + F3 (migrations 0008, 0011): result must reference a configured
  -- parameter; NUMERIC takes one numeric value with the parameter unit (DEMO-TST-ASSAY, synthetic)
  ok := false; msg := null;
  begin
    insert into public.test_results (parameter, test_definition_id, unit_id)
      select 'TEST-F1-NONE', id, unit_id from public.test_definitions where code = 'DEMO-TST-ASSAY';
    msg := 'insert succeeded';
  exception when others then ok := true; msg := 'rejected: ' || sqlerrm;
  end;
  delete from public.test_results where parameter like 'TEST-F1%';
  return query select 'T-DB-14', 'test_results rejects a result with no value', ok, msg;

  ok := false; msg := null;
  begin
    insert into public.test_results (parameter, test_definition_id, unit_id, value_numeric, value_text)
      select 'TEST-F1-BOTH', id, unit_id, 1.5, '<LOQ' from public.test_definitions where code = 'DEMO-TST-ASSAY';
    msg := 'insert succeeded';
  exception when others then ok := true; msg := 'rejected: ' || sqlerrm;
  end;
  delete from public.test_results where parameter like 'TEST-F1%';
  return query select 'T-DB-15', 'test_results rejects both numeric and text value', ok, msg;

  ok := false; msg := null;
  begin
    insert into public.test_results (parameter, test_definition_id, unit_id, value_numeric)
      select 'TEST-F1-NUM', id, unit_id, 4.25 from public.test_definitions where code = 'DEMO-TST-ASSAY';
    ok := true; msg := 'numeric result accepted';
  exception when others then msg := sqlerrm;
  end;
  delete from public.test_results where parameter like 'TEST-F1%';
  return query select 'T-DB-16', 'test_results accepts a numeric-only result', ok, msg;

  -- T-DB-17..18 column review F2: relevance_score is numeric 0..1 (migration 0010)
  ok := false; msg := null;
  begin
    insert into public.ai_retrieval_citations (relevance_score) values (1.5);
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  delete from public.ai_retrieval_citations where relevance_score = 1.5;
  return query select 'T-DB-17', 'relevance_score rejects a value above 1', ok, msg;

  ok := false; msg := null;
  begin
    insert into public.ai_retrieval_citations (relevance_score) values (0.8731);
    ok := true; msg := 'numeric score accepted';
    -- probe row is undone by rolling back this sub-block (DEC-09 forbids physical delete on ai_retrieval_citations from 0053/0054 on)
    raise exception 'T-DB-18 probe rollback' using errcode = 'P9002';
  exception when sqlstate 'P9002' then null;
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-18', 'relevance_score accepts a value between 0 and 1', ok, msg;

  -- T-DB-19 column review F4 (migration 0012): samples.status accepts only MBS §15.4 lifecycle values
  ok := false; msg := null;
  begin
    update public.samples set status = 'received' where id = (select id from public.samples limit 1);
    msg := 'update succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-19', 'samples.status rejects a value outside the MBS lifecycle', ok, msg;

  -- T-DB-20 column review F7 (migration 0013): utilization_pct is a percent 0..100 (numeric(5,2))
  ok := false; msg := null;
  begin
    insert into public.resource_status_snapshots (resource_type, resource_id, utilization_pct) values ('TEST-F7', gen_random_uuid()::text, 150);
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  delete from public.resource_status_snapshots where resource_type = 'TEST-F7';
  return query select 'T-DB-20', 'utilization_pct rejects a value above 100', ok, msg;

  -- T-DB-21 column review F8 (migration 0013): no free-text unit column left on containers and limits
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and column_name = 'unit' and table_name in ('sample_containers', 'specification_limits');
  return query select 'T-DB-21', 'container and limit units are references (no text unit column)', n = 0, 'text unit columns=' || n;

  -- T-DB-22 AT-31 (negative): custody events are append-only (trg_append_only). The insert is rolled back afterwards.
  ok := false; msg := null;
  begin
    insert into public.custody_events (event_type) values ('TEST-AT31');
    begin
      update public.custody_events set event_type = 'TEST-AT31-CHANGED' where event_type = 'TEST-AT31';
      msg := 'update succeeded';
    exception when check_violation then ok := true; msg := 'check_violation';
    when others then msg := sqlerrm;
    end;
    raise exception 'T-DB-22-ROLLBACK';
  exception when others then
    if sqlerrm <> 'T-DB-22-ROLLBACK' then ok := false; msg := 'insert failed: ' || sqlerrm; end if;
  end;
  return query select 'T-DB-22', 'custody event update is blocked (append-only, AT-31)', ok, msg;

  -- T-DB-23 (0014 F5, DEC-60): regulatory_sources rejects an invalid source_category
  ok := false; msg := null;
  begin
    insert into public.regulatory_sources (code, name, source_category) values ('TEST-REG-BAD', 'Invalid Cat', 'INVALID_CAT');
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-23', 'regulatory_sources rejects an invalid source_category (0014)', ok, msg;

  -- T-DB-24 (0014 F5, DEC-60): validation_documents rejects an invalid doc_type
  ok := false; msg := null;
  begin
    insert into public.validation_documents (doc_type, version_label, status) values ('RANDOM_DOC', '1.0', 'Draft');
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-24', 'validation_documents rejects an invalid doc_type (0014)', ok, msg;

  -- T-DB-25 (0014 BR-02, DEC-59): a policy exception cannot exempt BR11_SOD (non-exemptable)
  ok := false; msg := null;
  declare u1 uuid; u2 uuid;
  begin
    select id into u1 from public.users order by id limit 1;
    select id into u2 from public.users order by id offset 1 limit 1;
    if u1 is null or u2 is null then
      msg := 'fewer than two users; test cannot run';
    else
      begin
        insert into public.policy_exceptions (policy_code, authorized_by_user_id, qa_approved_by_user_id, reason, scope_type, expires_at)
        values ('BR11_SOD', u1, u2, 'TEST-T-DB-25 invalid bypass attempt', 'SYSTEM', now() + interval '1 day');
        msg := 'insert succeeded';
      exception when check_violation then ok := true; msg := 'check_violation';
      when others then msg := sqlerrm;
      end;
    end if;
  end;
  return query select 'T-DB-25', 'policy exception cannot exempt BR11_SOD (BR-02 guardrail)', ok, msg;

  -- T-DB-26 (0014 FR-048, DEC-59): controlled import cannot bulk-import test_results
  ok := false; msg := null;
  declare u1 uuid;
  begin
    select id into u1 from public.users order by id limit 1;
    if u1 is null then
      msg := 'no users; test cannot run';
    else
      begin
        insert into public.import_batches (batch_code, operation_mode, target_entity, content_hash_sha256, executed_by_user_id)
        values ('TEST-IMP-BAD', 'IMPORT_COMMIT', 'test_results', repeat('a', 64), u1);
        msg := 'insert succeeded';
      exception when check_violation then ok := true; msg := 'check_violation';
      when others then msg := sqlerrm;
      end;
    end if;
  end;
  return query select 'T-DB-26', 'import batch cannot commit into a regulated entity (FR-048)', ok, msg;

  -- T-DB-27 (0014 F3, DEC-57): test_definitions rejects an unknown rounding rule
  ok := false; msg := null;
  begin
    insert into public.test_definitions (code, name, result_type, rounding_rule) values ('TEST-RND-BAD', 'Bad Rounding', 'NUMERIC', 'MAGIC_ROUND');
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-27', 'test_definitions rejects an unknown rounding_rule (DEC-57)', ok, msg;

  -- T-DB-28 (0014 F7, DEC-60): reference_standards.potency must be positive
  ok := false; msg := null;
  begin
    insert into public.reference_standards (code, potency) values ('TEST-POT-BAD', 0);
    msg := 'insert succeeded';
  exception when check_violation then ok := true; msg := 'check_violation';
  when others then msg := sqlerrm;
  end;
  return query select 'T-DB-28', 'reference standard potency must be > 0 (F7)', ok, msg;

  -- T-DB-29 (0014 DEC-61 / GAP-02): RPO/RTO baseline exists and RLS is enabled on all 11 new tables
  select count(*) into n from public.system_settings where setting_key = 'backup.rpo_rto_targets';
  select count(*) into m from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
   where ns.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
     and c.relname in ('dosage_forms','stability_protocols','stability_chambers','stability_conditions',
       'competency_assessments','instrument_authorizations','calculation_versions',
       'validation_risk_assessments','system_settings','policy_exceptions','import_batches');
  return query select 'T-DB-29', 'NFR-12 RPO/RTO baseline present and RLS enabled on 11 new tables (DEC-61, GAP-02)',
    (n = 1 and m = 11), 'baseline=' || n || ' rls_tables=' || m;

  -- T-DB-12 seed present and labelled SIMULATED
  select count(*) into n from public.organizations where code = 'DEMO-ORG' and name_en like '%SIMULATED%';
  return query select 'T-DB-12', 'demo organization present and labelled SIMULATED', n = 1, 'matches=' || n;
end $$;

-- Wave 1 suite (DEC-64): T-DB-30..41, defined in tests/db/wave1_tests.sql (run that file first)
select * from public.run_db_integrity_tests()
union all
select * from public.run_wave1_db_tests();
