# SBDMA-LIMS · Wave 5 Unified Close

Date: 2026-12-27. Owner directive 33 (`عمل ممتاز ومنضب (33)`), decisions recorded in `DEC-99`.

**Status: Wave 5 CLOSED (approved in DEC-100). Merged to `main` by fast-forward (see `docs/SESSION_HANDOFF.md`). Wave 6 station 6A-0 started on `staging/wave-6`; migration `0048` NOT authorised.**
`QA_SignOff` is empty (DEC-49). Merge needs the owner's explicit approval.

Scope of this close: read-only verification, owner decisions, and documentation. No application code, no database change, no new migration, no Playwright mutating re-run, no `http_5b` re-run, no new SIMULATED rows. Evidence is in `tests/evidence/w5-close/`.

---

## 1. Scope delivered (Wave 5 screens)

| Station | Screens | Module | DEC | Report |
|---|---|---|---|---|
| 5C-1 | 12 | M15 (RBAC, audit, backup, monitoring, settings, logins) | DEC-96 / DEC-97 | `docs/WAVE5_5C1_REPORT.md` |
| 5C-2 | 6 | M22 (document control, library, review, training), M23 (workflow, inbox) | DEC-97 | `docs/WAVE5_5C2_REPORT.md` |
| 5C-3 | 3 | M24 (departments, sites, import dry run) | DEC-98 / DEC-99 | `docs/WAVE5_5C3_REPORT.md` |
| **Total** | **21 of 21** | | | |

Database stations: 5A (`0044`, `0045`), 5B (`0046`), 5C-3 (`0047`). Stations 5C-1 and 5C-2 had no migration.

Wave 5 coverage is 21/21 screens, all tagged IMPLEMENTED in `page-manifest.json` with their station label. The manifest-wide picture is in section 3.

---

## 2. Migrations `0044–0047`

| File | Purpose | Dry run | Live | Notes |
|---|---|---|---|---|
| `0044_wave5_5a_m15_rbac_audit_backup.sql` | M15 RBAC, audit, backup tables, locked settings | `tests/evidence/w5-5a/migration_0044_dry_run.log` | `tests/evidence/w5-5a/migration_0044_live.log` | Log shows return value only. |
| `0045_wave5_5a_m22_m24_docs_workflow_sites.sql` | M22, M24 docs, workflow and site functions | `tests/evidence/w5-5a/migration_0045_dry_run.log` | `tests/evidence/w5-5a/migration_0045_live.log` | Log shows return value only. |
| `0046_wave5_5b_session_end_export_org.sql` | Session end, audit CSV export, org functions | `tests/evidence/w5-5b/migration_0046_dry_run.log` | `tests/evidence/w5-5b/migration_0046_live.log` | **Thin log**: `[]` only, no header or exit code. `migration_0046_live_attempt1.log` is also `[]`. See GAP-W5-0046-LOG. |
| `0047_wave5_5c3_review_guard_training_list.sql` | Self-review guard (403), TRAINING_COORDINATOR on document list | `tests/evidence/w5-5c3/migration_0047_dry_run.log` | `tests/evidence/w5-5c3/migration_0047_live.log` | `remaining_select_on_revoked = 0`. |

Scope checks (`tests/evidence/w5-close/git_diff_and_migration_scope.txt`):

- `git diff --name-status origin/main..HEAD -- supabase/migrations`: only four **added** files, `0044` to `0047`.
- Changes to `0001–0043` against `origin/main`: **0 files**.
- Migration files on `origin/main`: 43. On the head: 47.

Live schema (read-only check on project `fuibcbzujdhrbwrnkzxu`, 2026-12-27):

- The nine Wave 5 tables exist: `backup_restore_tests`, `backup_runs`, `document_reviews`, `document_versions`, `export_jobs`, `login_history`, `monitoring_snapshots`, `sop_assignments`, `user_sessions`.
- `SELF_REVIEW_FORBIDDEN` appears in 2 public functions (the `0047` change).
- Direct table privileges for `anon`, `authenticated` and `PUBLIC` on the nine tables: **0 rows** (DEC-67, DEC-94).
- The Supabase CLI migration ledger lists only 12 versions (`0001–0010` and two wave-2 entries). Waves 3 to 5 are applied through the project's own runner. This is the known `GAP-W4-MIGRATION-LEDGER`.

---

## 3. Page manifest reconciliation: 46/173 versus 140/173

Source files: `web/lib/page-manifest.json`, `web/lib/w1/pages.ts`, `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`. Full data: `tests/evidence/w5-close/page_manifest_reconciliation.json`.

**Facts:**

- The manifest has 173 rows. Its IDs match the CSV exactly. All 173 CSV rows are `APPROVED_BY_OWNER`.
- Manifest status: **46 IMPLEMENTED**, **127 SPECIFIED (ID only)**.
- `pages.ts` registers **140** screens. All 140 are in the manifest. The 33 not registered are all W6 (M17–M21).
- 140 = W1 24 + W2 34 + W3 43 + W4 18 + W5 21, the DEC-64 cumulative count.

| Wave | Manifest rows | Registered in `pages.ts` | Tagged IMPLEMENTED | Tagged SPECIFIED |
|---|---|---|---|---|
| W1 | 24 | 24 | 0 | **24** |
| W2 | 34 | 34 | 0 | **34** |
| W3 | 43 | 43 | 7 | **36** |
| W4 | 18 | 18 | 18 | 0 |
| W5 | 21 | 21 | 21 | 0 |
| W6 | 33 | 0 | 0 | 33 |
| **Total** | **173** | **140** | **46** | **127** |

The 46 IMPLEMENTED tags by station:

- 3C-1: 6 (M06 specification pages)
- 4C-1: 5 (`PG-QLT-QA-REVIEW`, a W3 page, plus four M11 review screens)
- 4C-2: 4 (M12 CoA)
- 4C-3: 10 (M14 reports)
- 5C-1: 12 (M15)
- 5C-2: 6 (M22, M23)
- 5C-3: 3 (M24)

**Explanation of the gap.** The 94 registered screens that read `SPECIFIED (ID only)` are W1 (24), W2 (34) and W3 (36). These were built in Waves 1 to 3 and are registered in `pages.ts`. Their manifest tags were never updated. The earlier 5C-3 report and handoff said the 140 figure "could not be reproduced from the manifest". It can now be reproduced from the code registry, not from the manifest tags. The label is the problem, not the build.

**Decision needed (owner, before Wave 6).** Two options:

1. Keep the tags as they are, and record the 94 screens as "built, label not updated" (GAP-W5-MANIFEST-STATUS).
2. Retag the 94 screens with their station labels, in a separate, evidenced change.

Per the directive, the manifest values are **not** changed by this close.

---

## 4. Acceptance criteria (unified Wave 5)

| AT | Status | Basis | Evidence paths |
|---|---|---|---|
| **AT-10** | **PASS** | Post-approval protection (Wave 4) plus the Wave 5 audit surface. | See below. |
| **AT-13** | **PASS** | Zero direct table privileges on the nine Wave 5 tables. Derived roles refused `approve_sign`. `LOCKED_SETTING` enforced. Roles refused in DB, API and browser. | See below. |
| **AT-33** | **PASS** (caveat) | `derived_roles_no_approve_sign` PASS, `no_exposed_test_functions` PASS, regulated-entity import refusal PASS for `audit_events`. | See below. Caveat: `samples` is not in the DB list (GAP-5C3-IMPORT-SAMPLES-DB, Station 6A). |
| **AT-14** | **PARTIAL** | Free-tier snapshot is PROVISIONAL. `live_tables_touched = false`. RPO/RTO baseline stored. Restore test deferred. | Stays PARTIAL until M21 (Wave 6) and `GAP-W5-PROD-BACKUP-RPO-RTO`. |
| **AT-34** | **PARTIAL** | Import guard present. Portability proof-of-concept deferred. | Stays PARTIAL until M21 (Wave 6). |

**AT-10 evidence:**

- Post-approval protection, Wave 4. `tests/evidence/w4-4a/db_suites_4a_final.json`:
  - `S4A-28`: an amendment after revoke creates version 2 and keeps version 1 unchanged.
  - `S4A-29`: `UPDATE` on `test_results` refused (`23514`). "No silent edit."
  - `S4A-30`: `audit_events` is append-only (`UPDATE` and `DELETE` refused).
  - Same results in `tests/evidence/w4-4c1/db_suites_4c1.json` and `w5-5c3/run_db_suites_5c3.json`.
- Correction as a linked event, Wave 4. `T-DB-38` (AT-31): correction is a linked new event. Original unchanged. Passes in `w4-4c1`, `w4-4c2`, `w4-4c3` and `w5-5c3`.
- Audit reads and export, Wave 5:
  - `tests/evidence/w5-5a/run_db_suites_after_5a.json`, `S5A-01`: AUDITOR reads audit events through `wf_list_audit_events`.
  - `tests/evidence/w5-5b/run_db_suites_after_5b.json`, `S5B-05`, `S5B-06`, `S5B-07`: AUDITOR may request the CSV export. AUDITOR and ANALYST refused other exports.
  - `tests/evidence/w5-5c1/role_matrix_5c1.json`: `PG-ADM-AUDIT`, `en` and `ar`. AUDITOR allowed. ANALYST denied. QA_OFFICER denied. 120 of 120 rows pass, `rest_requests = 0`, 0 failures.
  - `tests/evidence/w5-5c1/admin_flow_5c1.json`: AUDITOR `POST` to role matrix refused (403). AUDITOR sees the role-permission write on `PG-ADM-AUDIT` (`seen: true`). CSV export `audit-events-PROVISIONAL.csv`, `std21: true`. `rest_requests: 0`.

**AT-13 evidence:**

- Zero direct privileges on the nine tables for `anon`, `authenticated`, `PUBLIC`: live read-only check, 0 rows. Also `S5A-40` (`grants=0`) and `S5B-04`.
- `oq_db_checks` AT-13 rows (`run_db_suites_5c3.json`): `authenticated_select_only_on_allowlist_new_tables` PASS, `no_write_or_anon_grants_new_tables` PASS, `rls_enabled_new_tables` PASS.
- Derived roles refused `approve_sign`: `S5A-11` (AUDITOR, even for SUPER_ADMIN) and `S5A-12` (AI_SERVICE). `DERIVED_ROLE_NO_APPROVE_SIGN` in the API flow (`admin_flow_5c1.json`).
- `LOCKED_SETTING` refused in the database: `S5A-44` and `S5A-45`. Also HTTP 409 `LOCKED_SETTING` in `tests/evidence/w5-5b/http_5b_results.json`.
- Browser role matrices: `w5-5c1` 120/120, `w5-5c2` 72/72, `w5-5c3` 96/96.

**AT-33 evidence** (`tests/evidence/w5-5c3/run_db_suites_5c3.json`, `oq_db_checks`):

- `derived_roles_no_approve_sign`: PASS.
- `no_exposed_test_functions`: PASS.
- `import_blocks_regulated_entities`: PASS.
- `S5C3-10`: `audit_events` refused by `ck_import_blocks_regulated_records` (`23514`).
- Caveat: the DB list in `ck_import_blocks_regulated_records` (0014) does not include `samples`. The API route refuses `samples`. Moved to Station 6A (`0048`) per DEC-99 §1. The import is dry-run only (GAP-W5-IMPORT-COMMIT).

**Note on the canonical coverage map.** `docs/AT_COVERAGE_MAP_WAVE3.csv` is a Wave 3 close artifact. It still shows AT-10 and AT-33 as PARTIAL, because it was not rewritten. This close's AT table supersedes it for Wave 5. The map was not edited.

---

## 5. SIMULATED records inventory (DEC-09, nothing deleted)

Live row counts on the nine Wave 5 tables, from a read-only query (`tests/evidence/w5-close/simulated_inventory_live.json`):

| Table | Total rows | 5A | 5B | 5C-1 | 5C-2 | 5C-3 |
|---|---|---|---|---|---|---|
| `backup_restore_tests` | 2 | 0 | 2 (linked) | 0 | 0 | 0 |
| `backup_runs` | 2 | 0 | 2 | 0 | 0 | 0 |
| `document_reviews` | 8 | 0 | 1 | 0 | 5 | 2 |
| `document_versions` | 9 | 0 | 2 | 0 | 5 | 2 |
| `export_jobs` | 5 | 0 | 2 | 3 | 0 | 0 |
| `login_history` | 4 | 0 | 2 | 2 | 0 | 0 |
| `monitoring_snapshots` | 2 | 0 | 2 (no text field) | 0 | 0 | 0 |
| `sop_assignments` | 10 | 0 | 0 | 0 | 8 | 2 |
| `user_sessions` | 4 | 0 | 2 | 2 | 0 | 0 |
| **Total** | **46** | **0** | **15** | **7** | **18** | **6** |

- 15 + 7 + 18 + 6 = 46 rows, matching the table total.
- `SIMULATED-5A`: no rows. The 5A suite left no tagged rows in these tables.
- `backup_restore_tests` and `monitoring_snapshots` have no tag column. They are attributed to 5B through their linked `backup_runs` and the run timestamps recorded in `WAVE5_5B_REPORT.md` section 7.
- Audit rows created by these runs are append-only and are not counted here.
- Nothing was deleted (DEC-09). Cleanup is at the owner's request only.

---

## 6. Read-only checks on the last code commit

**Code state.** The code commit is `322d273`. Commits after it (`d60a833`, `12e3199`) are documentation plus the `tsc_5c3_final.log` evidence. `git diff --name-only 322d273 HEAD` outside `docs/` returns only `tests/evidence/w5-5c3/tsc_5c3_final.log`. No code has changed since `322d273`.

| Gate on `322d273` | Result | Log |
|---|---|---|
| `tsc --noEmit` (web, incl. tests) | exit 0, empty output | `tests/evidence/w5-5c3/tsc_5c3_final.log` |
| `next build` (final, clean `.next`) | exit 0 (5C-3 delivery) | `tests/evidence/w5-5c3/next_build_5c3_final.log` |
| Smoke | 33/33 passed | `tests/evidence/w5-5c3/smoke_5c3.log` |
| DB suites | 0 FAIL. 36 PASS, 9 SKIPPED (`oq_db_checks`). No `passed: false` anywhere in the file. | `tests/evidence/w5-5c3/run_db_suites_5c3.json` |
| `oq-api` gated | 89 PASS, 0 FAIL, 20 SKIPPED, 2 PARTIAL | `tests/evidence/w5-5c3/oq_api_gated.json` |
| `oq-api` ungated | 69 PASS, 0 FAIL, 34 SKIPPED, 2 PARTIAL | `tests/evidence/w5-5c3/oq_api_ungated.json` |
| Browser role matrix 5C-3 | 96/96, 0 `/rest/v1/` requests | `tests/evidence/w5-5c3/role_matrix_5c3.json` |
| Browser flow 5C-3 | passed | `tests/evidence/w5-5c3/playwright_5c3_flow_rerun.log` |
| Secret scan | 0 blocking hits | `tests/evidence/w5-5c3/secret_scan_5c3.txt` |

**Protected trees.** Against `origin/main`, the Wave 5 evidence folders contain only additions. The close stage added none (check repeated at the close commit, `tests/evidence/w5-close/protected_trees.txt`). The waves 2 to 4 evidence folders and `oq-latest` show 0 changes against `origin/main`.

**`service_role`.** `SUPABASE_SERVICE_ROLE_KEY` is read only in `web/lib/server/wf4.ts`, which imports `server-only`. Smoke check `T-APP-17` (`web/tests/smoke.mjs`) passes on this check. The literal `service_role` also appears in other tracked `web/` files: comments in `wf5.ts`, `api.ts`, `session.ts` and the CoA verify route, the `.env.example` placeholder, and tests that check for the key's absence. None of these reads the key. Recorded here so the owner can decide whether to tighten the wording of T-APP-17.

**Credential files and launcher.** Mode checked with `stat` only. Contents were not read or printed: `600` for `Supabase-vercel-github access token.txt`, `load_tokens.sh` and `test_accounts_credentials.txt`.

**`require_mfa_aal2`.** Documented as off (`GAP-W4-MFA-DEMO-ENROLLMENT`). The read-only live check did not find a `%mfa%` key in `public.system_settings`, so the live value was not confirmed by query. It must be verified in the configuration before go-live.

**`QA_SignOff`.** Empty in all Wave 5 records (DEC-49).

**`Ignored Build Step`.** Unchanged. The Vercel deployment record shows `[ "$VERCEL_ENV" = "production" ] && exit 0 || exit 1`.

---

## 7. Pre-production blockers and open gaps

### 7.1 Pre-production blockers (marked in `REQUIREMENTS_GAP_REGISTER.md`)

`GAP-5C2-SELF-REVIEW` is closed (DEC-98) and is removed from this list.

| Gap | Severity | Status | Owner action |
|---|---|---|---|
| `GAP-W4-MFA-DEMO-ENROLLMENT` | High | Open. `require_mfa_aal2` off. | Enrol MFA for AUTH_APPROVER and QA_OFFICER, then turn the control on (DEC-16). |
| `GAP-W4-TOKEN-ENTROPY` | High | Open. About 122 random bits, not 256. | Upgrade the token (`pgcrypto` or server-side). |
| `GAP-W4-CRED-EXPOSURE` | High | Open. Passwords of 11 SIMULATED test accounts were printed in session output. | Owner decides on rotation. |
| `GAP-W5-PROD-BACKUP-RPO-RTO` | High | Open. Production RPO and RTO not proven. Free plan has no PITR. | Prove before go-live. Also gates AT-14. |
| `GAP-W4-COA-STORAGE` | Medium | Open. Deferred. No private bucket decided for CoA PDFs. | Owner decides bucket and access rule. |
| `GAP-W4-VERIFY-RATE-LIMIT` | Medium | Open. In-memory limit per instance. | Shared store before production. |
| `GAP-W5-LOGIN-FAILED-CAPTURE` | Medium | Open, deferred to pre-production (DEC-95 §1.4). | Cover through Auth Hooks or Supabase Auth logs. |
| `GAP-W5-USER-WRITES` | Medium | Read-only in Wave 5 (DEC-95 §1.3). | Needs Supabase Auth Admin or `service_role`. Decide before production. |
| `GAP-5C1-SESSION-NOT-RECORDED` | Medium | Open. Pre-production blocker (DEC-97, D-5C1-6). | Record sign-in sessions in the sign-in path. |
| `GAP-W4-RESULT-FIXTURE-DELETE` | Low | Open. DELETE on `test_results` not blocked (DEC-09 debt). | Move fixtures to SIMULATED and block DELETE. |

### 7.2 Other Wave 5 items still open (not marked as blockers)

- `GAP-W5-IMPORT-COMMIT` (Medium): import is dry-run only. Commit needs a QA approval flow.
- `GAP-W5-SNAPSHOT-SCOPE` (Medium): the snapshot covers configuration only. Restore into an isolated schema not done. Part of AT-14.
- `GAP-W5-OLD-TABLES-DELETE-GUARD` (Low): older admin tables have no physical-delete guard.
- `GAP-W5-ROLE-REVOKE-DELETE` (Low): revoking a role permission deletes the mapping row (audited).
- `GAP-5C1-ROLE-NARROW` (Medium): page gates narrowed to the API for five screens.
- `GAP-5C1-USER-END-SESSION` (Low): cannot end another user's session from the UI.
- `GAP-W5-MANIFEST-STATUS` (Medium): owner decision on 94 screen tags (section 3).
- `GAP-W5-0046-LOG` (Low): thin `0046` logs (section 2).

### 7.3 Deferred from 5C-2 (stay OPEN, documented)

`GAP-5C2-DOC-UPLOAD`, `GAP-W4-COA-STORAGE`, `GAP-5C2-NEW-DOCUMENT`, `GAP-5C2-USER-PICKER`, `GAP-5C2-MY-ASSIGNMENTS`, `GAP-5C2-WORKFLOW-WRITE`, `GAP-5C2-DOC-LABEL-SYNC`.

### 7.4 From 5C-3 (DEC-99)

- `GAP-5C3-IMPORT-SAMPLES-DB` (Medium): moves to Station 6A (`0048`).
- `GAP-5C3-LAB-DIRECTOR-M24` (Low): fail-closed kept. Waits for lab confirmation (DEC-36).
- `GAP-5C3-DEPT-MANAGER-POSITIVE` (Low): deferred test gap.

### 7.5 Carried to Wave 6

- `AT-14` and `AT-34` stay PARTIAL until M21 (`PG-VAL-EVIDENCE`, `PG-VAL-OQ`) and `GAP-W5-PROD-BACKUP-RPO-RTO`.
- The 33 W6 screens (M17–M21) have no registry entries yet.

---

## 8. Merge readiness

| Item | Value |
|---|---|
| Branch | `origin/staging/wave-5` |
| `origin/main` | `bde3718`, not touched |
| Last code commit | `322d273` (Vercel `dpl_98fohkbbhqp32D2Dqaiv1naPv867`, READY) |
| Diff against `origin/main` | 171 files changed, 31 677 insertions, 24 deletions, at `12e3199`. Migrations `0044–0047` only. Deletions are status lines in `page-manifest.json` (21), `pages.ts` (1) and `run_db_suites.py` (2). |
| Close commit | `a516546` on `origin/staging/wave-5`. Vercel `dpl_HNMdW2hn8BYFHAy8oiEPRdT6UvMc`: **READY** (alias `sbdma-lims-git-staging-wave-5-tadkeeras-projects.vercel.app`). |
| Last pushed SHA | The delivery-record commit that follows `a516546` (see `docs/SESSION_HANDOFF.md`, top section). Its Vercel state is checked separately. |
| `QA_SignOff` | Empty (DEC-49) |
| Merge | **Not done.** Waiting for the owner's explicit approval to merge into `main`, and for approval to start Wave 6. |

---

## 9. Process notes

- The 5C-3 final stage ran `next build` before `tsc`, which the directive requires. `tsc` was run afterwards and passed. The docs-only push `d60a833` went out before that run. No code changed.
- Plain `git push` has no credential in the shell. The push uses the token from the environment through an inline helper. The token was never printed.
- A run-1 trainco role-matrix failure in 5C-3 did not reproduce in two later runs. Cause unproven (D-5C3-5, accepted by owner in DEC-99).
- The `0046` migration logs are thin (GAP-W5-0046-LOG). The objects are confirmed in the live schema by a read-only check. No re-run was allowed in this close.
- AT-10 PASS rests on the Wave 4 post-approval tests (S4A-28 to S4A-30, T-DB-38) and the Wave 5 audit tests. The Wave 3 coverage map still reads PARTIAL. It was not rewritten.

---

## 10. Decisions needed from the owner before Wave 6

1. Approve or reject the Wave 5 close on `staging/wave-5` (this report).
2. Merge to `main`: explicit approval required (DEC-18, DEC-27, DEC-49).
3. Manifest tags for the 94 registered W1–W3 screens (section 3, GAP-W5-MANIFEST-STATUS).
4. Accept or re-verify the thin `0046` migration logs (GAP-W5-0046-LOG).
5. Confirm the pre-production blocker classification in section 7.1.
6. Start of Station 6A (`0048`, `GAP-5C3-IMPORT-SAMPLES-DB`) after owner approval.

**Stop point.** Wave 6 has not started. No merge into `main` has been made.
