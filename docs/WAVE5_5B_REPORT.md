# Wave 5 · Station 5B close report (API layer) · DEC-95

Status: **5B executed. Stopped before 5C-1.** Owner review required before any UI work.
Branch: `staging/wave-5`. `origin/main` is not touched (`bde3718`). No production deploy. No Vercel setting changed.

## 1. Scope delivered

- Migration `0046_wave5_5b_session_end_export_org.sql` (cumulative; 0001–0045 not modified).
- API routes `web/app/api/v1/wf5/` (27 route files, 38 HTTP methods) for M15, M22, M23 and M24, as listed in DEC-95 §2.
- Shared helper `web/lib/server/wf5.ts` (no `service_role`; read and write RPC wrappers; STD-21 CSV with PROVISIONAL tag).
- Error mapping extended in `web/lib/server/errors.ts`: `LOCKED_SETTING` 409, `DERIVED_ROLE_NO_APPROVE_SIGN` 422, `SESSION_NOT_ACTIVE` 409, and other named 5A/5B codes.
- Tests: `tests/db/station5b_tests.sql` (14), `tests/w5-5b/http_5b.mjs` (61).

## 2. Migration 0046

| Object | Purpose | Notes |
|---|---|---|
| `wf_end_my_session()` | End the caller's most recent ACTIVE session | Added beyond the owner list. Needed because `authenticated` has no direct read of `user_sessions`, so the client cannot learn a session id. |
| `wf_end_user_session(uuid)` | End one session by id, owner only | Not found or not owner → `SESSION_NOT_FOUND`. Already ended → `SESSION_NOT_ACTIVE`. |
| `wf_upsert_location(uuid,text,text,text,text)` | Create or update a location by code in a site (SUPER_ADMIN) | New. 5A had no location write. |
| `wf_request_export(...)` (replaced) | AUDITOR may request `CSV_REPORT` for `PG-RPT-AUDIT` only | Needed by the owner's AT-10 test. All other exports stay SUPER_ADMIN and QA_OFFICER, as in 0045. |
| `drop function wf_update_department(uuid,text,text)` | Removes a stray overload | Created by mistake in the first apply. Wave 2 `wf_update_department` (0021) is the one in use. |

Grants: `execute` to `authenticated` only, for every function in 0046. No table grants. Department update reuses 0021.

Evidence in `tests/evidence/w5-5b/`:
- `migration_0046_dry_run.log` and `migration_0046_live.log` (final file, applied after `BEGIN ... ROLLBACK`).
- `migration_0046_live_attempt1.log` (first apply, contained the stray overload; kept for the record, DEC-09).

Catalog check after apply: the four functions exist, are `SECURITY DEFINER`, and are executable by `authenticated` but not by `anon`. `wf_update_department` shows only the 0021 six-argument signature.

## 3. API routes

| Area | Routes (all under `/api/v1/wf5/`) |
|---|---|
| M15 audit | `GET audit`, `POST audit/export` (CSV, `PROVISIONAL` file name) |
| M15 RBAC | `GET users`, `GET roles`, `GET/POST role-matrix` |
| M15 logins | `GET login-history`, `GET sessions`, `POST sessions/login`, `POST sessions/end` |
| M15 backup | `GET/POST backup/runs`, `GET backup/restore-tests`, `POST backup/runs/{id}/verify` |
| M15 monitoring | `GET/POST monitoring` |
| M15 settings | `GET/POST feature-flags`, `GET/POST settings` |
| M22 documents | `GET documents`, `GET/POST documents/{id}/versions`, `GET/POST documents/{id}/sop`, `GET/POST versions/{id}/reviews` |
| M23 workflow | `GET workflows`, `GET notifications`, `POST notifications/{id}/read` |
| M24 organisation | `GET departments`, `PATCH departments/{id}`, `GET/POST sites`, `GET/POST locations`, `GET/POST import-batches` |

Rules applied in the routes: zod validation (422 `VALIDATION`), UUID path check (422), bearer or cookie session (401 `UNAUTHENTICATED`). Refusals come from the database (403 `FORBIDDEN_ROLE`, 409, 422, 404), never 200. Import targets: route allow-list. Regulated entities (`samples`, `test_results`, `certificates`, `electronic_signatures`, `audit_events`, `custody_events`, `ai_policy_events`) return `REGULATED_ENTITY_BLOCKED` before the database is called. The database check `ck_import_blocks_regulated_records` is a second barrier.

## 4. Test results

| Suite | Result | Notes |
|---|---|---|
| `tests/db/station5b_tests.sql` | 14/14 PASS | Every write in a rolled-back block. Helpers dropped by the runner. |
| `tools/run_db_suites.py` (full) | 0 FAIL | rls 25, integrity 64, wave2 31, stations 2C to 4C2 and w3close all 0 FAIL, station5a 45/45, station5b 14/14, station4a 40/40. |
| `oq_db_checks` | 36 PASS, 9 SKIPPED, 0 FAIL | Same baseline as 5A. AT-09 `derived_roles_no_approve_sign` PASS. AT-13 grant checks PASS. AT-33 `derived_roles_no_approve_sign`, `no_exposed_test_functions`, `import_blocks_regulated_entities` PASS. |
| `tests/w5-5b/http_5b.mjs` | 61/61 PASS | Run 1 had 59/60 (one wrong review decision in the test, then corrected). Run 2 is the result kept: `tests/evidence/w5-5b/http_5b_run2.log` and `http_5b_results.json`. Run 1 log kept. |
| `tests/smoke.mjs` | 33/33 | T-APP-06 PASS, T-APP-17 PASS. |
| `tests/oq-api.mjs` ungated | 0 FAIL | PASS 69, SKIPPED 34, PARTIAL 2 (Wave 3 items, unchanged). |
| `tests/oq-api.mjs` gated (`RUN_MUTATING_OQ=1`) | 0 FAIL | PASS 89, SKIPPED 20, PARTIAL 2. |
| `tsc --noEmit` | exit 0 | Also inside `next build`. |
| `next build` | exit 0 | All 27 wf5 routes generated. |
| Secret scan | 0 hits | `CREDENTIAL_VALUES_LOADED 14`, no matches in any file. |
| T-APP-17 (service role) | 0 references outside `wf4.ts` | 5B code has none. |

Port 3000: an old `next-server` (PID 730411) was stopped by PID, and the port was confirmed free before the final build. The 5B server then ran on 3000 for the HTTP and smoke tests.

## 5. Acceptance criteria (AT) status after 5B

| AT | Status | Basis |
|---|---|---|
| AT-10 | **PARTIAL, API part PASS** | AUDITOR and SUPER_ADMIN read audit and login, AUDITOR export, ANALYST and QA refused, AUDITOR writes refused, admin write visible in audit. Full closure after the 5C screens (owner). |
| AT-13 | PASS | DB grant checks PASS. HTTP AT13-01 to AT13-08: revoke and restore, derived-role `approve_sign` refused, locked keys refused. |
| AT-33 | PASS | DB catalog checks PASS (derived roles, test functions not exposed, regulated import blocked). |
| AT-14 | PARTIAL | Free-plan PROVISIONAL snapshot and non-destructive rehearsal PASS (`live_tables_touched = false`). Production RPO and RTO not proven. Stays PARTIAL until Wave 6 (M21). |
| AT-34 | PARTIAL | Depends on M21 (Wave 6). |

## 6. Deviations and decisions to confirm

1. **Extra function `wf_end_my_session`.** Not on the owner list. Needed because `authenticated` cannot read `user_sessions`. Owner to confirm.
2. **AUDITOR export widened.** `wf_request_export` now allows AUDITOR only for `CSV_REPORT` on `PG-RPT-AUDIT`. Owner to confirm this reading of DEC-35 as amended in DEC-94.
3. **`wf_upsert_location` added.** Location write was not in 5A.
4. **Stray overload.** The first 0046 apply created `wf_update_department(uuid,text,text)` by mistake. Dropped in the same file and re-applied. Live state is verified.
5. **Revoke-and-restore probe changed a scope note.** The HTTP test revoked and restored one QA_OFFICER mapping (twice, once per run). A grant writes the reason text as `scope_note`, so the restored mapping's `scope_note` is the probe text, not the original. Owner to check the QA_OFFICER row in `role_permissions` and restore the original note if needed.
6. **Error codes.** Owner named `LOCKED_SETTING` without a status: 409 chosen. `DERIVED_ROLE_NO_APPROVE_SIGN`: 422 (owner allowed 403 or 422).
7. **Department update.** Uses the Wave 2 function (0021), with `expected_version`. Stale version → 409 `VERSION_CONFLICT`.

## 7. Inventory of SIMULATED-5B records (DEC-09, nothing deleted)

Counts from the live database after both HTTP runs (run 1 and run 2). All tagged `SIMULATED-5B` unless noted.

| Table or object | Rows | How tagged |
|---|---|---|
| `login_history` | 2 | `client_label` |
| `user_sessions` | 2 | `client_label`; both ENDED |
| `backup_runs` | 2 | `reason` |
| `backup_restore_tests` | 2 | linked to the runs above; `live_tables_touched = false` |
| `monitoring_snapshots` | 2 | no free-text field; count is all rows created by the two runs |
| `export_jobs` | 2 | `reason` |
| `document_versions` | 2 | `storage_key` prefix `sim/SIMULATED-5B` |
| `document_reviews` | 1 | `comment` (run 1 review refused by design, see §4) |
| `import_batches` | 2 | `batch_code` prefix `S5B-` (dry run only) |
| `sites` | 1 | code `S5B-SITE` |
| `locations` | 1 | code `S5B-LOC` |
| `system_settings` | 1 | key `flag.s5b_sim_flag`, set to `enabled: false` after the test |
| `role_permissions` | 0 rows added | one QA_OFFICER mapping revoked and restored per run (see §6.5) |
| `audit_events` | many | automatic, from `trg_w5_audit` and the wf functions |

The DB suite (`station5b_tests.sql`) writes nothing that persists. Every check is inside a rolled-back block.

## 8. Open items

- **AT-10:** API part PASS. Full closure after 5C (owner rule).
- **`GAP-W5-LOGIN-FAILED-CAPTURE`:** open, pre-production gate (DEC-95 §1.4).
- **`GAP-W5-USER-WRITES`:** read-only in Wave 5. Create and deactivate are a pre-production gate.
- **`GAP-W5-PROD-BACKUP-RPO-RTO`:** pre-production blocker.
- **`GAP-W5-IMPORT-COMMIT`:** dry run only. Commit needs a QA approval design.
- **Portability export file:** not in 5B. Audit CSV done. Other export kinds follow in 5C or later.
- **G-5A-06:** present in `docs/WAVE5_5A0_GAP_NOTE.md`. It is not mirrored as a row in `REQUIREMENTS_GAP_REGISTER.md`. The 9 `GAP-W5-*` rows are there.
- **Pre-5A open items from the 5A report:** the function count (36 live, all from 0044 and 0045, confirmed in this session; the earlier "12" was not reproduced) and the pre-existing table question (see 5A report §1; new-table OIDs are all above the highest existing table OID, which is consistent with creation by 0044 and 0045 but is not a formal proof).

## 9. Delivery

- Commit `e1e0921` pushed to `origin/staging/wave-5` (non-force, `2859665..e1e0921`). `origin/main` unchanged at `bde3718`.
- Vercel preview `dpl_6Z47Xp7BamK9T4r7feLeSUmsYRhJ` for `e1e0921`: **READY** (aliased to `sbdma-lims-git-staging-wave-5-tadkeeras-projects.vercel.app`). Production not deployed. Ignored Build Step unchanged.

## 10. Stop point

5B is executed. No 5C-1 or UI work has started. Owner review of this report is required first.
