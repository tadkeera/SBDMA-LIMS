# Wave 4 unified close report (M11, M12, M14 and the review queue)

Status: **CLOSED ON `staging/wave-4`, PENDING OWNER MERGE APPROVAL.** QA_SignOff: (empty, DEC-49). Decision DEC-90.
No code, migration, or UI change after `736f83c`. Not merged to `main`. Wave 5 not started.

## 1. Scope delivered
- **Screens: 18 new Wave 4 screens plus one activation.** 4C-1: `PG-REV-INBOX`, `PG-REV-TECH`, `PG-REV-APPROVAL`, `PG-REV-SIGN` (4). 4C-2: `PG-COA-BUILDER`, `PG-COA-VERSIONS`, `PG-COA-REVOKE`, `PG-COA-VERIFY` (4). 4C-3: ten `PG-RPT-*` (10). Activation: `PG-QLT-QA-REVIEW` (QA_OFFICER path, 4C-1). Counted from `web/lib/page-manifest.json`: 5 entries with `Station 4C-1` (4 new + the activation), 4 with `Station 4C-2`, 10 with `Station 4C-3`.
- **Routes:** `/rev/*`, `/coa/*`, `/rpt/*`, `/qlt/qa-review`. `ar` (RTL) and `en` (LTR).
- **API:** `/api/v1/wf4/` (4B). Service role only in `web/lib/server/wf4.ts` (`import "server-only"`, T-APP-17 PASS).

## 2. Migrations
- Wave 4 migrations: **`0040`–`0043`** (`0040` 4A; `0041` verify grant; `0042` 4B CoA document; `0043` 4C-1 review reads). Directive text said "0039–0043": **`0039` is Wave 3** (`3C-5`, unplanned, DEC-82), so it is not part of Wave 4.
- `0001–0038`: **no diff against `origin/main`** and none since the Wave 4 base (`fff0a37`).
- `0039`: no diff against `origin/main`.
- No migration was added in 4C-1, 4C-2, 4C-3 or this close. No `0044`.
- Dry-run and live logs: present for `0042` (`tests/evidence/w4-4b/migration_0042_*.log`) and `0043` (`tests/evidence/w4-4c1/migration_0043_*.log`). **No dry-run or live log file for `0040` or `0041` exists in the repository.** The DB suites run against them (4A, 4C-2), but the dry-run record is missing. Recorded as a documentation gap in §7.

## 3. Acceptance criteria (final status)

| AT | Status | Evidence |
|---|---|---|
| AT-07 | **PASS** (DEC-91, see §3.1) | Browser OOS auto-open: `web/tests/e2e/w4-close/at07-browser.spec.ts` (tag `SIMULATED-W4CLOSE-AT07`). FAIL entered through `/les/results`, server `FAIL`, OOS case opened, sample `OOS_Hold`, 0 `/rest/v1/` requests: `tests/evidence/w4-close/at07_browser.json`, `at07_db_check.json`. Supporting: 4C-1 `review_flow_4c1.json` (approval block, HTTP 422 `OOS_OPEN`); 4C-2 `coa_flow_4c2.json` (issue block). `GAP-3C5-AT07-BROWSER` closed. |
| AT-09 | **PASS** for the directive scope (see §3.2) | `review_flow_4c1.json` (20 steps): REAUTH refused (401), self-review refused (`SELF_REVIEW_FORBIDDEN`, 403), second review by the same reviewer refused (`SOD_PRIOR_REVIEWER`, 403), technical then QA then final approval to `Approved`. DB `station4a_tests.sql` S4A-04..07 (self-review, SUPER_ADMIN BR-11, AUDITOR and derived roles DEC-58, ANALYST), S4A-09 (REAUTH), S4A-13/14/16. Role matrix `role_matrix_4c1.json` (126 rows, 0 `/rest/v1/`). |
| AT-10 | **PARTIAL** (kept until M15, wave 5) | Browser: `review_flow_4c1.json` (approved result locked; reason under 15 characters refused, 422; amendment accepted, history versions 1 and 2, v1 kept; sample back to `Under_Technical_Review`). DB: S4A-25, S4A-28, S4A-29, S4A-30. `M15` not built. |
| AT-11 | **PASS** | `tests/evidence/w4-4c2/coa_flow_4c2.json` (20/20): issue on an approved sample gives `CoA-2026-000015`, SHA-256 (64 hex), verification key shown once and not on the page after dismissal; PDF downloads (`application/pdf`, 5049 bytes); key absent from list JSON and detail HTML; `COA_ACTIVE_LOCK` (409); `REASON_REQUIRED` (422); `ALREADY_REVOKED` (409). DB: `station4c2_tests.sql` (15/15), S4A-19, S4A-23, S4A-25..27. |
| AT-12 | **PASS** | `coa_flow_4c2.json`: anonymous `/coa/verify` with a valid key shows `Valid` and exactly the seven public fields, 0 leaked tokens, 0 `/rest/v1/`; Arabic page RTL; after revoke, `Revoked` with `revoked_at`; unknown key `Not Found`; empty key 422. DB: S4A-20 (token stored as SHA-256 only), S4A-21, S4A-22. |
| AT-33 | **PASS** | `tests/evidence/w4-4c3/db_suites_4c3.json`: 0 failures in all suites. `derived_roles_no_approve_sign` PASS; `import_blocks_regulated_entities` PASS; `no_exposed_test_functions` PASS. `station3c5` S3C5-01 (no direct grant on wave-3 tables). `station4a` S4A-01 (no direct privilege on wave-4 tables), S4A-03 (anon no EXECUTE). |

### 3.1 AT-07: PASS (DEC-91)
Owner file (DEC-91) chose Option B: one short Playwright browser test. Fixture: `tools/w4close_at07_fixture.py` (create-only, SIMULATED rows, no deletes). Spec: `web/tests/e2e/w4-close/at07-browser.spec.ts` (same placement as the other Wave 4 specs; outputs in `tests/evidence/w4-close/`).

**Clean run** (tag `SIMULATED-W4CLOSE-AT07-R004854`, one pass, analyst persona):
- Sample A (`…-R004854-A`), value 25 on spec 10..20 entered through the `/les/results` form: server `spec_outcome` FAIL, OOS case `7fa83b86-51cc-4d43-8edb-ad64bc6a1b8b` opened (Phase_I, `prior_sample_status` In_Testing), sample `OOS_Hold` in the samples list, case visible in the OOS register (`/en/qlt/oos`). Result `26c297d3-bb28-4d5e-bfa4-53607abc760a`, run `73480997-9e33-49fb-8795-46ea10311e0f`.
- Sample B (`…-R004854-B`), value 15 (control): PASS, no OOS case, sample stays `In_Testing`. Result `48cbb46a-bbef-4387-b35e-141a2b0dfd37`, run `660cd1e9-4563-4b96-bb41-122f201b214e`.
- `/rest/v1/` requests in the browser session: 0. Playwright result: 1 passed. DB check: `tests/evidence/w4-close/at07_db_check.json`.

**Earlier attempts (kept, not deleted, DEC-09).** Tag `SIMULATED-W4CLOSE-AT07-20270101004653`. The first run entered FAIL on sample A, which opened OOS `5e2dbd64…` and set `OOS_Hold`. It then stopped at a register assertion that was wrong (the register shows the short case ID, not the sample number). The spec was fixed and the second run entered 25 again on sample A while it was already `OOS_Hold`. The DB accepted that result (v2) and opened a second OOS `de4c7de4…` with `prior_sample_status` In_Testing. That second run passed, but its FAIL did not start from `In_Testing`, so it is not used as proof. The clean run above replaces it. Those attempt records remain in the DB and in `at07_browser_attempt2.json` and `at07_fixture_attempt12.json`.

**Observation for the owner (not blocking, not changed).** `wf_record_test_result` checks only that the run is `Running`, not the sample status. So a second result can be entered on a sample already in `OOS_Hold`, and it opens a second OOS case. The migration comment (0028 / 0027 `wf_open_oos_case`) describes that case as intended. Please confirm that this is the intended rule.

**Server clock.** DB timestamps are the server clock (2027-01-01 UTC). The session date is 2026-12-27. Nothing was backdated.

### 3.2 AT-09: scope of PASS
PASS covers the M11 cycle, REAUTH, self-review and dual-review refusal, the BR-11 and DEC-58 role blocks, and the QA path. **Delegation is not covered.** `GAP-W4-DELEGATION-MODEL` (High, open) says LAB_DIRECTOR and delegated approvers cannot approve; the owner deferred it, and it stays open.

## 4. Gates (DEC-72)
Gates ran on `736f83c` (the 4C-3 build, with the `?q=` change). No code has changed since.

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | `tests/evidence/w4-4c3/tsc_4c3_final.log` |
| `next build` | exit 0 | `tests/evidence/w4-4c3/next_build_4c3_final.log` |
| Smoke 33/33 (T-APP-17 PASS) | **33/33**, re-run for close | `tests/evidence/w4-close/smoke_close.log` |
| ANALYST `?q=` RLS check | PASS: positive control (assigned `SMP-2026-00510`) shown; unassigned `DEMO-S-0001` not shown | `tests/evidence/w4-close/rls_q_check.json` |
| DB suites | 0 failures, AT-33 and derived roles PASS | `tests/evidence/w4-4c3/db_suites_4c3.json` (rls 25/25, station4a 40/40, station4c2 15/15) |
| `oq-api` ungated | PASS 69 / SKIPPED 34 / PARTIAL 2 | `tests/evidence/w4-4c3/oq_api_ungated.json` |
| `oq-api` gated | PASS 89 / SKIPPED 20 / PARTIAL 2 | `tests/evidence/w4-4c3/oq_api_gated.json` |
| Playwright 4C-3 | flow 20/20; matrix 200/200, 0 `/rest/v1/` | `tests/evidence/w4-4c3/report_flow_4c3.json`, `role_matrix_4c3.json` |
| Regression 4C-2 matrix | PASS (run before the `?q=` change) | `tests/evidence/w4-4c3/playwright_4c2_regression_matrix.log` |
| Secret scan | 0 blocking hits | `tests/evidence/w4-close/secret_scan_close.log` |

Port 3000 was stopped by PID and confirmed at 0 listeners before the close run. No mutating test was re-run in this close (`4C-1`/`4C-2` Playwright and DB fixtures not re-run).

## 5. Protected trees and credentials
- `git diff` since the Wave 4 base (`fff0a37`): **no deletions** in `tests/evidence/oq-latest`, `oq-ungated`, `oq-w3-gated`, `w3-*`, `w4-4a`, `w4-4b`, `w4-4c1`, `w4-4c2`. The 4C-3 commit (`736f83c`) touched only `tests/evidence/w4-4c3`, the 4C-3 code, and docs.
- Folders named `1C` and `2026-12-28` are not in the repository tree. They could not be compared.
- Wave 4 diff: 198 files, +35,995 / −78 since the base. Deletions are deliberate: `dashboard/samples` (`?q=`), `qlt/qa-review` (4C-1 activation), `dash/exec` and `dashboard/page.tsx` (role-aware deviation card, `GAP-W4-DASH-DEV-ROLE`), `page-manifest.json` and `pages.ts` (status and registry), `web/tests/e2e/oq/helpers.ts` (changed in wave 4; reason not re-audited in this close), `tools/run_db_suites.py` (suite keys), and `smoke.mjs` (T-APP-06).
- `supabase/migrations`: 4 files added (`0040`–`0043`), no changes to existing migrations.
- Credential files `test_accounts_credentials.txt`, `demo_credentials.txt`, and the uploaded `Supabase-vercel-github access token.txt`: mode 600 (checked by `stat`, not read). `/home/user/work/.web_env.local`: mode 600. The file `tokens` was not found at the expected path.
- `require_mfa_aal2` stays `false`. The Ignored Build Step is unchanged.

## 6. SIMULATED records (DEC-09, nothing deleted)
- `SIMULATED-4A`, `SIMULATED-4B`, `SIMULATED-4C1`, `SIMULATED-4C2` rows stay in the database (`samples` rows with those prefixes; total 201 samples after 4C-2). They are the cause of the T-APP-06 issue fixed by `?q=`.
- `SIMULATED-4C3`: Playwright tag. Reports use the existing SIMULATED fixture data. No new CoA or report fixture rows were created by 4C-3.
- `CoA-2026-000013` and `CoA-2026-000015` stay (both revoked).

## 7. Open gaps and pre-production blockers
- Open and deferred: `GAP-W4-REPORT-DEPT-SCOPE`, `GAP-W4-RPT-PDF-XLSX`, `GAP-3C5-REPORT-EXPORT`, `GAP-W4-PDF-ARABIC`, `GAP-W4-SHELL-H1`, `GAP-W4-REVIEW-EMPTY-STATE`, `GAP-W4-DELEGATION-MODEL` (High), `GAP-W4-AUTH-FLAKE`.
- Pre-production blockers, not blocking the close: `GAP-W4-TOKEN-ENTROPY`, `GAP-W4-RESULT-FIXTURE-DELETE`, `GAP-W4-MFA-DEMO-ENROLLMENT`, `GAP-W4-COA-STORAGE`, `GAP-W4-VERIFY-RATE-LIMIT`, `GAP-W4-CRED-EXPOSURE`.
- `AT-10` needs M15 (wave 5).
- Documentation gap (not blocking): no dry-run or live log file for migrations `0040` and `0041` in the repository. Owner or 4A owner to locate or record.

## 8. Merge readiness
- Branch `staging/wave-4` at the close commit. `origin/main` stays `a571026`. No PR opened, no merge, no push to `main`.
- Owner merges to `main` by PR after reviewing this report (AT-07 is PASS, §3.1, DEC-91).
- Vercel status for the close commit: recorded in `docs/SESSION_HANDOFF.md`.
- `QA_SignOff` empty (DEC-49).

## 9. Stop
Stopped at the wave 4 close, before the merge to `main` and before Wave 5.

## DEC-92 final close (owner file 27)
- **Status:** Wave 4 FINAL CLOSE, approved by the owner. Merge of `staging/wave-4` into `main` authorised (see SESSION_HANDOFF for the merge SHA and the `main` deployment).
- **Acceptance (final):** AT-07 PASS · AT-09 PASS (delegation not covered, `GAP-W4-DELEGATION-MODEL` open) · AT-10 PARTIAL (until M15, Wave 5) · AT-11 PASS · AT-12 PASS · AT-33 PASS.
- **OOS observation:** approved as intended GxP behaviour (DEC-92). Parallel results on an `OOS_Hold` sample are allowed. Each FAIL opens its own OOS case. Approval and CoA issue stay blocked while any OOS case is open. No code change.
- **Token file:** `load_tokens.sh` set to mode 600 (flag from DEC-91 closed).
- **Guardrails:** `QA_SignOff` empty (DEC-49), six pre-production guardrails open, `require_mfa_aal2 = false` in the demo.

## DEC-91 addendum (AT-07 browser proof)
- **`web/tests/e2e/oq/helpers.ts` change (justified, within Wave 4 scope).** `git diff origin/main..HEAD -- web/tests/e2e/oq/helpers.ts` adds the four M11 review personas (`tech`, `approver`, `labdir`, `auditor`) as a `ReviewPersona` type, so the 4C-1 review-flow specs can log in as them. The existing `Persona` type and its maps are unchanged. This was needed for the 4C-1 review tests (DEC-87). It is not a product change.
- **Migration log note:** `0039` is Wave 3, and DEC-91 adds no migration.
- **Re-check after the DEC-91 change.** Smoke: the original 33/33 runner is not in the workspace, so it cannot be re-run. `smoke_close.log` (33/33, pre-change) stands. A live subset was re-run instead: 7 anonymous and login-page checks (`close_recheck_attempt3.txt`). Secret scan (`work/secret_scan.py`): 0 blocking hits, 0 files with hits, credential values not printed (14 loaded; the close log showed 15, and the difference is noted). The `secret_scan2.py` run reported "0 files scanned" and is not a valid gate. Permission check (stat only): 600 for `supabase_keys.env`, `demo_credentials.txt`, `test_accounts_credentials.txt` and `web/.env.local`. `web/.env` is absent. **`load_tokens.sh` is mode 644**, not 600. It is flagged and was not changed.
- **Not changed:** no application code, no migration, no DB schema change. QA_SignOff empty (DEC-49). `require_mfa_aal2 = false` in the demo. Six pre-production guardrails stay open.

