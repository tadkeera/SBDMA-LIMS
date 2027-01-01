# Wave 5 · Station 5C-3 report (M24 departments, sites, import; migration 0047)

Status: **delivered, `PENDING_WAVE`**. `QA_SignOff` stays empty (DEC-49). Decision record: DEC-98. Stop point: the unified Wave 5 close has not started.
Source of scope: Directive 32 (`عمل ممتاز ومنضب (32).txt`), `docs/WAVE5_PLAN.md`, `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`.

## 1. Screens (3, explicit)

| # | Page ID | Route | Module | Roles that see the screen (`web/lib/w1/pages.ts`) | Write controls (UI; the server decides) |
|---|---|---|---|---|---|
| 1 | PG-ADM-DEPTS | /adm/depts | M24 | SUPER_ADMIN, QA_OFFICER, DEPT_MANAGER, AUDITOR | SUPER_ADMIN, DEPT_MANAGER: update a department (`PATCH /api/v1/wf5/departments/{id}`) |
| 2 | PG-ADM-SITES | /adm/sites | M24 | SUPER_ADMIN, QA_OFFICER, DEPT_MANAGER, AUDITOR | SUPER_ADMIN: create or update a site (`wf_upsert_site`) and add a location (`wf_upsert_location`) |
| 3 | PG-ADM-IMPORT | /adm/import | M24 | SUPER_ADMIN, QA_OFFICER, AUDITOR | SUPER_ADMIN, QA_OFFICER: record a **dry-run** batch (`wf_record_import_batch`) |

Also changed: **PG-DOC-TRAINING** now includes TRAINING_COORDINATOR in its page gate (D-5C2-4). Its training-mode screen no longer reads the per-document versions list (see §3).

Wave 5 screens in the manifest: 21/21 (5C-1: 12, 5C-2: 6, 5C-3: 3). The manifest shows 46/173 screens as IMPLEMENTED in total. The directive expected 140/173; that figure could not be reproduced from `web/lib/page-manifest.json` and is to be reconciled at the unified Wave 5 close.

Each screen uses the shared `AdmScreen` read view and `AdmForm` write form (DEC-96). Arabic (RTL) and English (LTR) are both supported, and each screen shows the loading, empty, error and forbidden states.

## 2. Database: migration 0047

File: `supabase/migrations/0047_wave5_5c3_review_guard_training_list.sql`. Additive. `0001–0046` are not edited.

| Function | Change | Why |
|---|---|---|
| `wf_record_document_review(uuid,text,text)` | Refuses when `document_versions.created_by` equals the caller, with `SELF_REVIEW_FORBIDDEN` (SQLSTATE 42501). The rest of the body is the same as 0045. | GAP-5C2-SELF-REVIEW |
| `wf_list_documents()` | Adds TRAINING_COORDINATOR to the role list. The body is the same as 0045. | D-5C2-4, GAP-5C2-TRAINCO-DOCLIST |

Grants: `revoke all … from public, anon`, then `grant execute … to authenticated`. No table grants (DEC-67). `wf_list_sop_assignments` already accepted TRAINING_COORDINATOR in 0045 and is not changed.

Error mapping: `SELF_REVIEW_FORBIDDEN` → 403 was added to `web/lib/server/errors.ts`. Without it the error would have returned 403 `FORBIDDEN` with no named code.

Migration runs (both succeeded; probe `remaining_select_on_revoked = 0`):
- Dry run in `BEGIN…ROLLBACK`: `tests/evidence/w5-5c3/migration_0047_dry_run.log`
- Live: `tests/evidence/w5-5c3/migration_0047_live.log`

## 3. Deviations and findings (owner decision pending where stated)

- **D-5C3-1 (owner decision).** The CSV lists LAB_DIRECTOR (view) for PG-ADM-DEPTS and PG-ADM-SITES. The 0045 list functions do not accept LAB_DIRECTOR, so the page gate follows the database, as DEC-96 and DEC-97 do. Recorded as GAP-5C3-LAB-DIRECTOR-M24.
- **D-5C3-2 (finding, GAP-5C3-IMPORT-SAMPLES-DB).** `ck_import_blocks_regulated_records` (0014) does not list `samples`. The route refuses `samples` (REGULATED_TARGETS), so the database alone would accept a `samples` batch. Fixing this needs an additive migration, which needs owner approval. It was not added to 0047 because Directive 32 keeps 0047 to the two approved changes.
- **D-5C3-3 (verification limit, GAP-5C3-DEPT-MANAGER-POSITIVE).** The department form sends the current `manager_user_id` so a name-only edit does not clear the manager. `wf_update_department` sets `manager_id` on every call. The only demo department has no manager, so the browser test covers the null case only. The positive case was not run, and demo data was not changed to force it.
- **D-5C3-4 (UI change).** In training mode, `DocWorkspace` no longer calls `/documents/{id}/versions` and hides the versions section. The training coordinator is not allowed that read, and the screen does not need it. The same component is used by the other M22 screens, which are unchanged.
- **D-5C3-5 (verification note).** The first full role-matrix run showed 2 rows failing: TRAINING_COORDINATOR on PG-DOC-TRAINING, `moduleError` in en and ar. The cause was not isolated. After the D-5C3-4 change, the same check did not fail in either later run (a single-page probe, and a full matrix rerun that passed 96/96). The first run was the first cold request after a server restart, which is the most likely cause, but this is unproven. The final evidence is the passing run.
- **Test fixes during the station (not app defects).** Two flow-test defects were fixed in the test code: a missing reason in the department form (the server refused with `VALIDATION`, with no write) and a status-message race in the location step (the check matched an earlier `Done.` message). Neither changed app behaviour.

## 4. Verification

| Gate | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` (includes test files) | exit 0 | `tests/evidence/w5-5c3/tsc_5c3_d.log` |
| `npx next build` after the last app change | exit 0; 3 new routes in the output | `tests/evidence/w5-5c3/next_build_5c3_b.log` |
| DB `station5c3` suite (10 checks) | 10 PASS | `tests/evidence/w5-5c3/db_station5c3.json` |
| DB full suite `tools/run_db_suites.py` | 0 FAIL across all suites; `oq_db_checks` 36 PASS, 9 SKIPPED (gated), 0 FAIL; AT-33 checks PASS | `tests/evidence/w5-5c3/run_db_suites_5c3.json` |
| Smoke `web/tests/smoke.mjs` | 33/33 | `tests/evidence/w5-5c3/smoke_5c3.log` |
| OQ API, ungated | PASS 69, SKIPPED 34, PARTIAL 2, FAIL 0 | `tests/evidence/w5-5c3/oq_api_ungated.json` |
| OQ API, gated (`RUN_MUTATING_OQ=1`) | PASS 89, SKIPPED 20, PARTIAL 2, FAIL 0 | `tests/evidence/w5-5c3/oq_api_gated.json` |
| Playwright role matrix (`playwright.5c3.config.ts`) | 96/96 rows (6 screens × 8 personas × ar/en); 0 `/rest/v1/`; 0 relogins | `tests/evidence/w5-5c3/role_matrix_5c3.json` |
| Playwright flow | 22/22 steps; 0 `/rest/v1/`; 0 relogins | `tests/evidence/w5-5c3/flow_5c3.json` |
| Secret scan | 0 blocking hits | `tests/evidence/w5-5c3/secret_scan_5c3.txt` |
| `service_role` outside `web/lib/server/wf4.ts` (T-APP-17) | none in app code. The two test-side matches are existing strings that assert absence, and they are not changed in 5C-3 | grep at delivery |

The flow covers the directive's checks:
- **PG-ADM-DEPTS:** a department saved with the known version (version +1), and a stale write refused with `VERSION_CONFLICT` (409) in the UI.
- **PG-ADM-SITES:** a site and a location created under the `SIMULATED-5C3` tag, and the location found in the list under its site.
- **PG-ADM-IMPORT:** a dry run for `departments` accepted; `audit_events` refused by the server with `REGULATED_ENTITY_BLOCKED`, with no batch row created.
- **GAP-5C2-SELF-REVIEW:** a QA officer who created a version tries to review it on PG-DOC-REVIEW and is refused with `SELF_REVIEW_FORBIDDEN`, with no review row. A different reviewer (TECH_REVIEWER) can still review it (201).
- **D-5C2-4:** TRAINING_COORDINATOR opens PG-DOC-TRAINING in en and ar, sees the document list, and creates an SOP assignment through the UI. PG-DOC-CONTROL and PG-DOC-REVIEW remain Forbidden for it. Its version creation and review attempts are refused with 403 `FORBIDDEN_ROLE`.

DB checks (`tests/db/station5c3_tests.sql`, all inside rollback blocks, registered in `tools/run_db_suites.py`):

| ID | Check | Result |
|---|---|---|
| S5C3-01 | Each replaced function exists once | PASS |
| S5C3-02 | anon has no EXECUTE on either function | PASS |
| S5C3-03 | authenticated has EXECUTE on both | PASS |
| S5C3-04 | Author self-review refused, `SELF_REVIEW_FORBIDDEN` (42501) | PASS |
| S5C3-05 | A different reviewer may review a QA version | PASS |
| S5C3-06 | TRAINING_COORDINATOR lists documents and SOP assignments; refused for version creation and review (42501) | PASS |
| S5C3-07 | QA_OFFICER refused for `wf_update_department` (42501) | PASS |
| S5C3-08 | QA_OFFICER refused for `wf_upsert_site` (42501) | PASS |
| S5C3-09 | QA_OFFICER may record a dry run for `departments` | PASS |
| S5C3-10 | `audit_events` refused by `ck_import_blocks_regulated_records` (23514) | PASS |

## 5. SIMULATED-5C3 records (DEC-09: kept, not deleted)

Records written by the browser flow and kept (tagged `SIMULATED-5C3` or `S5C3` in the code). The flow ran three times. The first attempt failed before any write. The second and third attempts wrote the rows below; the third is the passing run.

| Kind | Count | References |
|---|---|---|
| Sites | 2 | `S5C3-1798776709840`, `S5C3-1798776951361` |
| Locations | 2 | `L5C3-1798776709840`, `L5C3-1798776951361` |
| Import batches (dry run, `departments`) | 2 | `SIM5C3-DRY-1798776709840`, `SIM5C3-DRY-1798776951361` |
| Document versions (QA self-review probe) | 2 | labels `S5C3-1798776709840`, `S5C3-1798776951361` |
| Reviews (TECH_REVIEWER, independent) | 2 | comment `SIMULATED-5C3 independent review` |
| SOP assignments (fixture user, `test.reception`) | 2 | reason `SIMULATED-5C3 training coordinator assignment` |
| Department version bumps (DEMO-MICRO) | 4 | version 3 → 7 (name and manager unchanged) |

Refused probes created no rows. The DB suite runs inside rollback blocks and leaves no rows. `run_db_suites` drops its helper routines at the end.

## 6. AT status

- **AT-10:** not marked PASS. It waits for the unified Wave 5 close.
- **AT-14 and AT-34:** PARTIAL until Wave 6.
- **AT-33:** PASS (derived roles, regulated-entity import check, no exposed test functions).
- **AT-09:** derived-roles check PASS.

## 7. Deferred and open

- Deferred by Directive 32 and still open: GAP-5C2-DOC-UPLOAD, GAP-W4-COA-STORAGE, GAP-5C2-NEW-DOCUMENT, GAP-5C2-USER-PICKER, GAP-5C2-MY-ASSIGNMENTS, GAP-5C2-WORKFLOW-WRITE, GAP-5C2-DOC-LABEL-SYNC.
- Closed in 5C-3: GAP-5C2-SELF-REVIEW (High), GAP-5C2-TRAINCO-DOCLIST (D-5C2-4).
- New: GAP-5C3-IMPORT-SAMPLES-DB (Medium), GAP-5C3-LAB-DIRECTOR-M24 (Low, owner decision), GAP-5C3-DEPT-MANAGER-POSITIVE (Low).
- Import is dry-run only. Approval and real import stay open under GAP-W5-IMPORT-COMMIT.

## 8. Delivery

- Branch: `staging/wave-5` only. `main` is not touched.
- Code commit: `322d273` pushed to `origin/staging/wave-5` (fast-forward from `a8af070`).
- Vercel preview for `322d273`: `dpl_98fohkbbhqp32D2Dqaiv1naPv867`, **READY** (alias `sbdma-lims-git-staging-wave-5-tadkeeras-projects.vercel.app`).
- Unified Wave 5 close: not started. `AT-10` stays unmarked.
- Final `tsc --noEmit` (web/, incl. tests): exit 0, log `tests/evidence/w5-5c3/tsc_5c3_final.log`. Run after the `322d273` code commit; the `d60a833` docs commit did not change code.
