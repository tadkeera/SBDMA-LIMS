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
| AT-07 | **PARTIAL** (not PASS, see §3.1) | DB: `tests/db/station4a_tests.sql` S4A-15, S4A-18 (OOS blocks approval and CoA). DB: `station4c2_tests.sql` S4C2-09 (OOS blocks issue). Browser: `tests/evidence/w4-4c1/review_flow_4c1.json` (approval page blocks while OOS is open; server `OOS_OPEN` HTTP 422); `tests/evidence/w4-4c2/coa_flow_4c2.json` (UI and server refuse issue, `OOS_OPEN`, HTTP 422). **Not proven in browser: the OOS auto-open on a FAIL result** (`GAP-3C5-AT07-BROWSER`). |
| AT-09 | **PASS** for the directive scope (see §3.2) | `review_flow_4c1.json` (20 steps): REAUTH refused (401), self-review refused (`SELF_REVIEW_FORBIDDEN`, 403), second review by the same reviewer refused (`SOD_PRIOR_REVIEWER`, 403), technical then QA then final approval to `Approved`. DB `station4a_tests.sql` S4A-04..07 (self-review, SUPER_ADMIN BR-11, AUDITOR and derived roles DEC-58, ANALYST), S4A-09 (REAUTH), S4A-13/14/16. Role matrix `role_matrix_4c1.json` (126 rows, 0 `/rest/v1/`). |
| AT-10 | **PARTIAL** (kept until M15, wave 5) | Browser: `review_flow_4c1.json` (approved result locked; reason under 15 characters refused, 422; amendment accepted, history versions 1 and 2, v1 kept; sample back to `Under_Technical_Review`). DB: S4A-25, S4A-28, S4A-29, S4A-30. `M15` not built. |
| AT-11 | **PASS** | `tests/evidence/w4-4c2/coa_flow_4c2.json` (20/20): issue on an approved sample gives `CoA-2026-000015`, SHA-256 (64 hex), verification key shown once and not on the page after dismissal; PDF downloads (`application/pdf`, 5049 bytes); key absent from list JSON and detail HTML; `COA_ACTIVE_LOCK` (409); `REASON_REQUIRED` (422); `ALREADY_REVOKED` (409). DB: `station4c2_tests.sql` (15/15), S4A-19, S4A-23, S4A-25..27. |
| AT-12 | **PASS** | `coa_flow_4c2.json`: anonymous `/coa/verify` with a valid key shows `Valid` and exactly the seven public fields, 0 leaked tokens, 0 `/rest/v1/`; Arabic page RTL; after revoke, `Revoked` with `revoked_at`; unknown key `Not Found`; empty key 422. DB: S4A-20 (token stored as SHA-256 only), S4A-21, S4A-22. |
| AT-33 | **PASS** | `tests/evidence/w4-4c3/db_suites_4c3.json`: 0 failures in all suites. `derived_roles_no_approve_sign` PASS; `import_blocks_regulated_entities` PASS; `no_exposed_test_functions` PASS. `station3c5` S3C5-01 (no direct grant on wave-3 tables). `station4a` S4A-01 (no direct privilege on wave-4 tables), S4A-03 (anon no EXECUTE). |

### 3.1 AT-07: why it stays PARTIAL
The owner's directive asked for AT-07 PASS on the basis of the approval and CoA blocks plus DB and HTTP proof. Those blocks are proven (table above). AT-07 as defined in the Wave 3 OQ report (`docs/OQ_RUN_WAVE3_20261231.md`, line 82) is the **OOS auto-open** (a FAIL result opens an OOS case and moves the sample to `OOS_Hold`). The DB side exists (migration 0027) but is not proven in a browser. `GAP-3C5-AT07-BROWSER` says the browser proof must be done in Wave 4 and is still open. Marking AT-07 PASS would claim a proof that does not exist. **Owner decision needed:** (a) accept PARTIAL until a browser auto-open proof is run, or (b) authorise a short browser proof (SIMULATED-W3CLOSE In_Testing fixture), then PASS.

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
- Open and deferred: `GAP-W4-REPORT-DEPT-SCOPE`, `GAP-W4-RPT-PDF-XLSX`, `GAP-3C5-REPORT-EXPORT`, `GAP-W4-PDF-ARABIC`, `GAP-W4-SHELL-H1`, `GAP-W4-REVIEW-EMPTY-STATE`, `GAP-W4-DELEGATION-MODEL` (High), `GAP-W4-AUTH-FLAKE`, `GAP-3C5-AT07-BROWSER` (AT-07).
- Pre-production blockers, not blocking the close: `GAP-W4-TOKEN-ENTROPY`, `GAP-W4-RESULT-FIXTURE-DELETE`, `GAP-W4-MFA-DEMO-ENROLLMENT`, `GAP-W4-COA-STORAGE`, `GAP-W4-VERIFY-RATE-LIMIT`, `GAP-W4-CRED-EXPOSURE`.
- `AT-10` needs M15 (wave 5).
- Documentation gap (not blocking): no dry-run or live log file for migrations `0040` and `0041` in the repository. Owner or 4A owner to locate or record.

## 8. Merge readiness
- Branch `staging/wave-4` at the close commit. `origin/main` stays `a571026`. No PR opened, no merge, no push to `main`.
- Owner merges to `main` by PR after reviewing this report and deciding on AT-07 (§3.1).
- Vercel status for the close commit: recorded in `docs/SESSION_HANDOFF.md`.
- `QA_SignOff` empty (DEC-49).

## 9. Stop
Stopped at the wave 4 close, before the merge to `main` and before Wave 5.
