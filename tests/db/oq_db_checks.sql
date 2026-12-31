-- =============================================================================
-- OQ database-layer checks for AT-01..AT-34 (SBDMA-LIMS-VAL-OQ-001 v1.0)
-- Read-only catalog checks: constraints, triggers, grants, RLS, seeded settings.
-- This file performs no DML, so there is nothing to roll back and no test rows
-- can be left behind. Run with: python3 tools/sb_query.py tests/db/oq_db_checks.sql
-- Status values: PASS, FAIL, SKIPPED (no DB-layer check exists for this AT in the
-- Demo; the reason is in detail). A SKIPPED row is never reported as PASS.
-- =============================================================================
with con as (
  select conname::text as n, contype::text as t, conrelid::regclass::text as tbl,
         pg_get_constraintdef(oid) as def
    from pg_constraint where connamespace = 'public'::regnamespace
),
trg as (
  select tgname::text as n, tgrelid::regclass::text as tbl, tgenabled::text as en
    from pg_trigger where not tgisinternal
),
new_tables as (
  select unnest(array['dosage_forms','stability_protocols','stability_chambers','stability_conditions',
    'competency_assessments','instrument_authorizations','calculation_versions',
    'validation_risk_assessments','system_settings','policy_exceptions','import_batches']) as t
),
allow_list as (
  select unnest(array['users','user_roles','roles','permissions','role_permissions','samples','test_requests','products',
    'audit_events','notifications','documents','workflow_definitions','workflow_instances','workflow_tasks','deviations',
    'quality_events','capa_actions','instruments','test_runs','certificates','test_results',
    'custody_events','custody_acknowledgements','sample_movements','sample_containers','sample_aliquots',
    'test_assignments','locations','sites','requesters','departments','batches','units_of_measure',
    'custody_condition_codes','sync_devices','oos_cases','analyst_capacity_snapshots',
    'resource_status_snapshots','bottleneck_observations','calculation_versions']) as t
),
derived_roles as (
  select unnest(array['AUDITOR','INSTRUMENT_OFFICER','INVENTORY_OFFICER','TRAINING_COORDINATOR','AI_SERVICE']) as r
),
-- Station 2C-4b: test-only routines (run_*_tests, rls_test_count) must not be executable by anon or authenticated.
-- Station 3A close (owner decision, file 11): functions named test_% are counted too. The one exception is
-- test_results_validate, a production TRIGGER function (migration 0011). The exception applies only to routines with
-- prorettype = 'trigger'::regtype, so no ordinary function with a similar name is excluded.
exposed_tests as (
  select count(*)::int as n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'public'
     and (p.proname like 'run\_%\_tests' or p.proname = 'rls_test_count' or p.proname like 'test\_%')
     and p.prorettype <> 'trigger'::regtype
     and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
),
checks(at_id, check_code, ok, detail) as (
  values
  -- AT-01 sample intake: unique sample number, lifecycle list, request link
  ('AT-01', 'samples_sample_no_unique', (select exists(select 1 from con where n='samples_sample_no_key' and t='u')), 'unique key on samples.sample_no'),
  ('AT-01', 'samples_status_chk_lifecycle', (select exists(select 1 from con where n='samples_status_chk' and t='c' and def like '%Registered%')), 'MBS 15.4 lifecycle list (0012)'),
  ('AT-01', 'samples_request_fk', (select exists(select 1 from con where tbl='samples' and t='f')), 'samples references test_requests'),
  -- AT-02 status rejection (list only; UI write flow is not built)
  ('AT-02', 'samples_status_chk_exists', (select exists(select 1 from con where n='samples_status_chk' and t='c')), 'list constraint present (existence only); rejection behaviour is in T-DB-19; UI rejection flow NOT_IN_DEMO'),
  -- AT-03 method and spec versions: no DB check in baseline
  ('AT-03', 'method_versions_effective_range', null, 'SKIPPED: NOT_IN_DEMO write flow; no DB check defined for AT-03 in baseline'),
  -- AT-04 instrument status list
  ('AT-04', 'ck_instruments_status_values', (select exists(select 1 from con where n='ck_instruments_status' and t='c' and def like '%Calibration_Expired%' and def like '%Out_Of_Service%')), 'calibration and out-of-service states (0014)'),
  -- AT-05 self-assessment and self-authorization blocked
  ('AT-05', 'competency_assessor_not_self', (select exists(select 1 from con where n='ck_competency_assessor_not_self' and t='c')), '0014'),
  ('AT-05', 'instrument_auth_not_self', (select exists(select 1 from con where n='ck_instrument_auth_not_self' and t='c')), '0014'),
  -- AT-06 rounding and numeric result rules (behaviour in integrity T-DB-14..16, 20, 21, 27)
  ('AT-06', 'rounding_rule_list', (select exists(select 1 from con where n='ck_test_definitions_rounding_rule' and t='c' and def like '%HALF_UP%')), 'DEC-57 list (0014)'),
  ('AT-06', 'significant_figures_range', (select exists(select 1 from con where n='ck_test_definitions_sig_figs' and t='c')), 'DEC-57 range 1..12 (0014)'),
  -- AT-07 OOS phase list
  ('AT-07', 'oos_phase_list', (select exists(select 1 from con where n='ck_oos_cases_phase' and t='c' and def like '%Phase_II%')), 'OOS phases (0014)'),
  -- AT-08 retest: no DB check in baseline
  ('AT-08', 'retest_rules', null, 'SKIPPED: NOT_IN_DEMO; no DB check defined for AT-08 in baseline'),
  -- AT-09 review: no derived role holds approve_sign (DEC-58); all five roles must exist
  ('AT-09', 'derived_roles_no_approve_sign', (select (select count(*) from roles where code in (select r from derived_roles)) = 5
        and not exists(select 1 from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
                        where r.code in (select r from derived_roles) and p.code = 'approve_sign')), 'DEC-58'),
  -- AT-10 audit trail append-only
  ('AT-10', 'audit_events_append_only', (select exists(select 1 from trg where tbl='audit_events' and n='trg_append_only' and en<>'D')), 'trg_append_only (0002)'),
  -- AT-11 CoA issuance: no DB check in baseline
  ('AT-11', 'coa_issue_rules', null, 'SKIPPED: NOT_IN_DEMO; no DB check defined for AT-11 in baseline'),
  -- AT-12 CoA verification: no DB check in baseline
  ('AT-12', 'coa_verify_rules', null, 'SKIPPED: NOT_IN_DEMO; no DB check defined for AT-12 in baseline'),
  -- AT-13 RLS deny-by-default on the 11 new tables, no anon or authenticated grants
  ('AT-13', 'rls_enabled_new_tables', (select count(*) = 11 from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
        where ns.nspname='public' and c.relkind='r' and c.relrowsecurity and c.relname in (select t from new_tables)), '11 tables with RLS (0014)'),
  -- DEC-67 (split of the former check no_anon_authenticated_grants_new_tables, approved by owner):
  -- A. no write grant to anon or authenticated, and no grant at all to anon, on the 11 Wave-0014 tables
  ('AT-13', 'no_write_or_anon_grants_new_tables', (select count(*) = 0 from information_schema.role_table_grants
        where table_schema='public' and table_name in (select t from new_tables)
          and ((grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE'))
               or grantee = 'anon')), 'DEC-67 A: no INSERT/UPDATE/DELETE/TRUNCATE to anon or authenticated; no grant to anon'),
  -- B. authenticated may hold SELECT only, and only on the approved 40-table allow-list (DEC-66, T-DB-09),
  --    with no blanket USING (true) policy on these 11 tables
  ('AT-13', 'authenticated_select_only_on_allowlist_new_tables', (select count(*) = 0 from information_schema.role_table_grants
        where table_schema='public' and grantee='authenticated' and table_name in (select t from new_tables)
          and not (privilege_type = 'SELECT' and table_name in (select t from allow_list)))
      and (select count(*) = 0 from pg_policies where schemaname='public' and tablename in (select t from new_tables)
          and coalesce(qual, '') in ('true', '(true)')), 'DEC-67 B: authenticated SELECT only, on the 0017/0018 allow-list; no USING (true) policy'),
  -- AT-14 backup targets (restore test itself DEFERRED)
  ('AT-14', 'rpo_rto_baseline_present', (select exists(select 1 from system_settings where setting_key='backup.rpo_rto_targets'
        and (value_jsonb->>'production_rpo_minutes')::int = 15 and (value_jsonb->>'production_rto_minutes')::int = 240)), 'DEC-61 values stored; restore test DEFERRED'),
  -- AT-15 regulatory source categories
  ('AT-15', 'regulatory_source_category_list', (select exists(select 1 from con where n='ck_regulatory_sources_category' and t='c')), 'F5 normalization (0014)'),
  -- AT-16 specification limits bounds
  ('AT-16', 'specification_limits_bounds', (select exists(select 1 from con where n='ck_specification_limits_bounds' and t='c')), 'lower <= upper (0014)'),
  -- AT-17 editions effective range (existence only)
  ('AT-17', 'regulatory_editions_effective_range', (select exists(select 1 from con where n='ck_regulatory_editions_effective_range' and t='c')), 'effective range check only; version history UI NOT_IN_DEMO'),
  -- AT-18 relevance score range
  ('AT-18', 'relevance_score_range', (select exists(select 1 from con where n='ai_citations_relevance_range_chk' and t='c')), '0..1 (0010)'),
  -- AT-19 AI document leakage: no DB check in baseline
  ('AT-19', 'ai_document_acl', null, 'SKIPPED: NOT_IN_DEMO; no AI screen in Demo'),
  -- AT-20 AI policy events append-only
  ('AT-20', 'ai_policy_events_append_only', (select exists(select 1 from trg where tbl='ai_policy_events' and n='trg_append_only' and en<>'D')), 'trg_append_only; AI_SERVICE role has no write path in Demo'),
  -- AT-21 hallucination abstention: no DB check
  ('AT-21', 'ai_abstention', null, 'SKIPPED: NOT_IN_DEMO; no AI screen in Demo'),
  -- AT-22 utilization percent bounds
  ('AT-22', 'utilization_pct_bounds', (select exists(select 1 from con where n='resource_status_snapshots_utilization_chk' and t='c')), '0..100 (0013)'),
  -- AT-23 queue age non-negative
  ('AT-23', 'queue_age_nonneg', (select exists(select 1 from con where n='ck_bottleneck_queue_age_nonneg' and t='c')), '>= 0 (0014)'),
  -- AT-24 offline idempotency and prohibited operations
  ('AT-24', 'sync_idempotency_unique', (select exists(select 1 from con where n='uq_sync_queue_idempotency' and t='u')), 'sync_queue_items'),
  ('AT-24', 'offline_prohibited_operations_seeded', (select exists(select 1 from system_settings where setting_key='offline.prohibited_operations')), 'ADR-006 list (0014)'),
  -- AT-25 sync conflicts: no DB check in baseline
  ('AT-25', 'sync_conflict_resolution', null, 'SKIPPED: NOT_IN_DEMO; offline UI not built'),
  -- AT-26 user status list
  ('AT-26', 'users_status_list', (select exists(select 1 from con where n='ck_users_status' and t='c' and def like '%Disabled%')), '0014 status list'),
  -- AT-27 validation document types and FMEA RPN
  ('AT-27', 'validation_doc_type_list', (select exists(select 1 from con where n='ck_validation_documents_doc_type' and t='c')), '0014'),
  ('AT-27', 'fmea_rpn_generated', (select exists(select 1 from pg_attribute a join pg_class c on c.oid=a.attrelid
        where c.relname='validation_risk_assessments' and a.attname='rpn' and a.attgenerated='s')), 'RPN is a stored generated column'),
  -- AT-28 change control states and BR-02 guardrail
  ('AT-28', 'change_control_status_list', (select exists(select 1 from con where n='ck_change_controls_status' and t='c')), '0014'),
  ('AT-28', 'policy_exception_non_exemptable', (select exists(select 1 from con where n='ck_policy_exception_non_exemptable' and t='c')), 'BR-02 (0014)'),
  -- AT-29 validation project states
  ('AT-29', 'validation_project_status_list', (select exists(select 1 from con where n='ck_validation_projects_status' and t='c')), '0014'),
  -- AT-30 custody chain: no DB check beyond existence
  ('AT-30', 'custody_chain_rules', null, 'SKIPPED: NOT_IN_DEMO write flow; no DB check defined for AT-30 in baseline'),
  -- AT-31 custody append-only
  ('AT-31', 'custody_events_append_only', (select exists(select 1 from trg where tbl='custody_events' and n='trg_append_only' and en<>'D')), 'trg_append_only; behaviour in integrity T-DB-22'),
  -- AT-32 mismatch detection: no DB check
  ('AT-32', 'receipt_mismatch_rules', null, 'SKIPPED: NOT_IN_DEMO; no DB check defined for AT-32 in baseline'),
  -- AT-33 RBAC: no derived role holds approve_sign; regulated entities blocked from bulk import
  ('AT-33', 'derived_roles_no_approve_sign', (select (select count(*) from roles where code in (select r from derived_roles)) = 5
        and not exists(select 1 from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
                        where r.code in (select r from derived_roles) and p.code = 'approve_sign')), 'DEC-58'),
  ('AT-33', 'no_exposed_test_functions', (select n = 0 from exposed_tests),
    'Station 2C-4b: count of test-only routines executable by anon/authenticated must be 0 (expected 0)'),
  ('AT-33', 'import_blocks_regulated_entities', (select exists(select 1 from con where n='ck_import_blocks_regulated_records' and t='c')), '0014 FR-048'),
  -- AT-34 portability: only the import guard is checked; the PoC is DEFERRED
  ('AT-34', 'import_guard_present', (select exists(select 1 from con where n='ck_import_blocks_regulated_records' and t='c')), 'guard only; portability PoC DEFERRED')
)
select at_id, check_code, 'DB-CATALOG'::text as layer,
       case when ok is null then 'SKIPPED' when ok then 'PASS' else 'FAIL' end as status,
       detail
  from checks
 order by at_id, check_code;
