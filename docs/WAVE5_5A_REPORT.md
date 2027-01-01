# Wave 5 · Station 5A · Close report (database layer)

Decision: DEC-94 (owner Directive 28). Branch `staging/wave-5`. Base `origin/main` at `bde3718`.
Scope: database layer only (migrations `0044`, `0045`, tests, evidence). No API (5B), no UI (5C), no edit to migrations 0001 to 0043, no Vercel or `main` change.

## 1. Migrations applied (live, then re-checked)

| File | What it does |
|---|---|
| `supabase/migrations/0044_wave5_5a_m15_rbac_audit_backup.sql` | M15: audit triggers (G-5A-02), locked-setting guard (G-5A-05), DEC-58 guard on role_permissions, 5 new tables, 18 `wf_*` functions (M15 list, write and read paths). |
| `supabase/migrations/0045_wave5_5a_m22_m24_docs_workflow_sites.sql` | M22 to M24: 4 new tables, 18 `wf_*` functions. |

Evidence (`tests/evidence/w5-5a/`):
- `migration_0044_dry_run.log`, `migration_0045_dry_run.log`: `BEGIN ... ROLLBACK` runs, no error.
- `migration_0044_live.log`, `migration_0045_live.log`: live apply, no error.
- `run_db_suites_after_5a.json` and `.log`: full suite after 5A.
- `smoke_5a.log`: app smoke, 33/33.
- `db_readonly_inspection.json`: read-only baseline from 5A-0.

## 2. New tables (9, DEC-94 §2e)

| Table | Migration | Notes |
|---|---|---|
| backup_runs | 0044 | Append-only. PROVISIONAL free-plan logical snapshot with payload, sha256, size. |
| backup_restore_tests | 0044 | Append-only. Non-destructive rehearsal result. `live_tables_touched` must be false. |
| login_history | 0044 | Append-only. Written by `wf_record_login_event`. |
| user_sessions | 0044 | Written on sign-in. Not yet ended (see §5). |
| monitoring_snapshots | 0044 | Append-only. Metrics computed in the function. |
| document_versions | 0045 | Append-only. Unique (document_id, version_no). |
| document_reviews | 0045 | Append-only. Decision REVIEWED or RETURNED. |
| sop_assignments | 0045 | Unique (document_id, user_id). |
| export_jobs | 0045 | Append-only. Request record only (no file in 5A). |

All 9: RLS on, zero grants for `anon`, `authenticated`, `PUBLIC`, no physical delete, row meta, audit trigger.

Not created (reused, DEC-94 §2e): `feature_flags` → `system_settings` (category FEATURE_FLAG, key prefix `flag.`). `import_jobs` → `import_batches`. `security_settings` → `system_settings`.

## 3. Screen coverage at database level (21 screens)

| Screen | Read functions | Write functions |
|---|---|---|
| PG-RPT-AUDIT | `wf_list_audit_events` (SUPER_ADMIN, AUDITOR) | `wf_request_export` (SUPER_ADMIN, QA_OFFICER) |
| PG-ADM-USERS | `wf_list_users` (SUPER_ADMIN) | none in 5A (see §5) |
| PG-ADM-ROLES | `wf_list_roles` (SUPER_ADMIN, AUDITOR) | none |
| PG-ADM-PERM | `wf_list_role_matrix` (SUPER_ADMIN, AUDITOR, QA_OFFICER) | none |
| PG-ADM-ROLEMATRIX | `wf_list_role_matrix` | `wf_set_role_permission` (SUPER_ADMIN, DEC-58 enforced) |
| PG-ADM-AUDIT | `wf_list_audit_events` | none |
| PG-ADM-LOGINS | `wf_list_login_history`, `wf_list_user_sessions` (SUPER_ADMIN, AUDITOR) | `wf_record_login_event` (own session) |
| PG-ADM-BACKUP | `wf_list_backup_runs`, `wf_list_backup_restore_tests` (SUPER_ADMIN) | `wf_run_logical_snapshot`, `wf_verify_logical_snapshot` |
| PG-ADM-MONITOR | `wf_list_monitoring_snapshots` (SUPER_ADMIN) | `wf_capture_monitoring_snapshot` |
| PG-ADM-FLAGS | `wf_list_feature_flags` (SUPER_ADMIN) | `wf_set_feature_flag` |
| PG-ADM-SETTINGS | `wf_list_system_settings` (SUPER_ADMIN, AUDITOR) | `wf_set_system_setting` (locked keys refused) |
| PG-SEC-SETTINGS | `wf_list_system_settings` | none (read-only view) |
| PG-DOC-CONTROL | `wf_list_documents` (SUPER_ADMIN, QA_OFFICER, TECH_REVIEWER, AUDITOR) | `wf_create_document_version` (QA_OFFICER) |
| PG-DOC-LIBRARY | `wf_list_document_versions` | none |
| PG-DOC-REVIEW | `wf_list_document_reviews` | `wf_record_document_review` (TECH_REVIEWER, QA_OFFICER) |
| PG-DOC-TRAINING | `wf_list_sop_assignments` | `wf_assign_sop` (QA_OFFICER, TRAINING_COORDINATOR) |
| PG-ADM-WORKFLOW | `wf_list_workflow_definitions` (SUPER_ADMIN, QA_OFFICER, AUDITOR) | none (read only) |
| PG-NOTIF-INBOX | `wf_list_my_notifications` (own items) | `wf_mark_notification_read` (recipient only) |
| PG-ADM-DEPTS | `wf_list_departments` | `wf_update_department` (existing, 0021) |
| PG-ADM-SITES | `wf_list_sites`, `wf_list_locations` | `wf_upsert_site` (SUPER_ADMIN) |
| PG-ADM-IMPORT | `wf_list_import_batches` (SUPER_ADMIN, QA_OFFICER, AUDITOR) | `wf_record_import_batch` (dry run only) |

## 4. Tests and gates

- `tests/db/station5a_tests.sql` (`run_station5a_db_tests`): **45 of 45 PASS**. Each write runs in a rolled-back block. Covers role denial, DEC-58, LOCKED_SETTING, append-only, RLS and grants, audit and delete triggers, M22 to M24 paths, and regulated-entity refusal.
- Full suite (`tools/run_db_suites.py`) after 5A: every station PASS, 0 FAIL. `rls` 25, `integrity_and_wave1` 64, `wave2` 31, `station2c` to `station4c2` and `w3close` all 0 FAIL, `station5a` 45/45. The harness dropped its 28 test routines; none of the station 5A helpers remain.
- `oq_db_checks`: 36 PASS, 9 SKIPPED (the same NOT_IN_DEMO items as before), 0 FAIL. Gates: `derived_roles_no_approve_sign` PASS (AT-09, AT-33), `no_exposed_test_functions` PASS (AT-33), `no_write_or_anon_grants_new_tables` PASS and `authenticated_select_only_on_allowlist_new_tables` PASS (AT-13).
- Live checks: 121 public tables (112 + 9), all with RLS. `wf_*` count and table count match the plan.
- `npx tsc --noEmit`: exit 0. `npx next build`: exit 0.
- `node tests/smoke.mjs` against a local build on port 3200: **33/33 PASS**. Port 3000 was already held by an older process, so it was not used.
- Secret scan on new and changed files: 0 matches (see §7).

## 5. Known gaps and limits (recorded in the gap register)

1. **Failed sign-ins are not captured.** `wf_record_login_event` runs only for a signed-in user. A server-side path is needed (GAP-W5-LOGIN-FAILED-CAPTURE). PG-ADM-LOGINS is partial.
2. **Sessions are not ended.** There is no sign-out path, so `user_sessions` rows stay ACTIVE (GAP-W5-SESSION-END).
3. **Free-plan backup is a rehearsal, not a restore.** The snapshot covers configuration and reference tables (departments, sites, locations, roles, permissions, role_permissions, system_settings). It does not cover transactional data. The rehearsal checks sha256 and that every row parses into its table type. It does not restore into an isolated schema. AT-14 stays PARTIAL (GAP-W5-SNAPSHOT-SCOPE). Production RPO/RTO is not claimed on the free plan (GAP-W5-PROD-BACKUP-RPO-RTO).
4. **Export is a request record only.** No file is generated in 5A (GAP-W5-EXPORT-FILE).
5. **Import is dry run only.** Commit needs its own QA approval flow (GAP-W5-IMPORT-COMMIT).
6. **Users screen is read only.** Creating or deactivating users needs a design decision and is not in 5A (GAP-W5-USER-WRITES).
7. **Revoking a role permission deletes the mapping row.** This is a physical delete on a mapping table. The delete is audited by `trg_w5_audit`, and DEC-09 guards only the new tables. Owner to confirm this is acceptable (GAP-W5-ROLE-REVOKE-DELETE).
8. **Existing tables not in 5A scope** still lack a physical-delete guard. Only the 9 new tables have one.

## 6. Open items before 5B

- AT-14 and AT-34 stay PARTIAL until Wave 6 (M21 pages), per DEC-94 §2(c).
- `GAP-W4-DELEGATION-MODEL` stays OPEN/DEFERRED, per DEC-94 §2(b).
- Owner review of this report and of §5 items 1, 2, 6 and 7.

## 7. Secret and hygiene checks

- Secret scan (keys, tokens, service role, password patterns) over migrations 0044 and 0045, the station 5A test file, the evidence folder, and the docs: 0 matches.
- `load_tokens.sh` was sourced only to export tokens into the environment, never printed. The GitHub push used the token as a per-command header and wrote nothing to git config.
- The 0001 to 0043 migrations are not edited. No application code was changed. No `main` push. No Vercel setting changed.

## 8. Stop point

Station 5A is closed. Station 5B (API `/api/v1/wf5/`) is not started and waits for owner approval of this report.
