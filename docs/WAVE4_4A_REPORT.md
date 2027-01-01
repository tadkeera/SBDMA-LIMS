# Wave 4 · Station 4A close report · database layer (M11 review and e-signature, M12 CoA, M14 reports)

Date: 2026-12-31. Owner file: `عمل ممتاز ومنضب (20).txt`. Decision: **DEC-85**. Branch: `staging/wave-4`.
Status: **4A closed. Stopped before 4B** (API `/api/v1/wf4/`), as the owner directed.

Wave 3 remains `PENDING_WAVE`, `QA_SignOff` empty (DEC-49). `main` is not touched. `origin/main` is at `a571026` (owner PR #2), and its production deployment is CANCELED by the Ignored Build Step (DEC-84).

## 1. What was delivered

| Item | Result |
|---|---|
| Migration `0040_wave4_4a_m11_m12_m14.sql` | Dry run in `BEGIN ... ROLLBACK` (HTTP 201, 7 helpers, 19 public functions, 3 triggers, 2 type changes). Live apply HTTP 201. |
| Migration `0041_wave4_4a_verify_grant.sql` | Dry run in `BEGIN ... ROLLBACK` together with `station4a_tests.sql`: 40/40 PASS, rolled back. Live apply. Removes `anon` EXECUTE from the public verify routine (§4). |
| Tests `tests/db/station4a_tests.sql` | 40 checks, registered in `tools/run_db_suites.py` as `station4a`. **40/40 PASS** live. |
| Full DB suites (live) | Every suite 0 FAIL. `oq_db_checks` 36 PASS / 9 SKIPPED / 0 FAIL. `AT-33 no_exposed_test_functions` PASS. `derived_roles_no_approve_sign` PASS (AT-09 and AT-33). |
| Web (exec dashboard and certificates module) | The only direct reads of `certificates` moved to `wf_coa_status_counts` and `wf_list_coa_certificates`. `tsc --noEmit` exit 0. `next build` exit 0. |
| Smoke (`web/tests/smoke.mjs`, production server) | **33/33 PASS**, exit 0 (`tests/evidence/w4-4a/smoke_4a.log`). |
| Secret scan | Tracked files and new files: **0 hits** on token, key and assignment patterns. |
| Protected files | `/home/user/uploads/Supabase-vercel-github access token.txt` and `/home/user/work/test_accounts_credentials.txt` remain mode 600. Neither was printed. No password rotation. |
| Playwright 14/14 (directive 19 item) | Confirmed from `tests/evidence/w3-close/playwright_w3close.log` (`14 passed (23.8m)`). Not rerun. |

Evidence: `tests/evidence/w4-4a/` (DB suites JSON and logs, tsc, build, smoke). The `tests/evidence/w3-close/` and `oq-latest` folders were not written.

## 2. Owner decisions applied (DEC-85, items 1–10 of the file)

| # | Decision | Implementation in 4A |
|---|---|---|
| 1 | CoA format: server-side PDF with SHA-256 and QR (§6.1) | Schema ready: `certificate_versions.content_hash` (SHA-256 of the canonical payload), `file_id`. The PDF itself is **4B** (`GAP-W4-COA-PDF`). Storage bucket choice still open (`GAP-W4-COA-STORAGE`). |
| 2 | QR token: random per version, stored as SHA-256 only | `wf_issue_coa_certificate` generates the token from two `gen_random_uuid()` values (about 122 random bits in total, not 256; `pgcrypto` is not installed; correction in DEC-86, gap `GAP-W4-TOKEN-ENTROPY`), stores `verification_token_hash` only, and returns the plain token **once**. Tests S4A-19, S4A-20. |
| 3 | E-signature: meanings, `record_hash`, re-auth, MFA | Meanings enforced by CHECK. `record_hash` = SHA-256 over record type, record id, content fingerprint, signer, meaning and time. Re-auth must be within 5 minutes (`REAUTH_REQUIRED`). `auth_aal` stored. MFA is refused (`MFA_REQUIRED`) when the user has a verified factor or the control `require_mfa_aal2` is on. The control is **off** for demo accounts (`GAP-W4-MFA-DEMO-ENROLLMENT`). Tests S4A-09, S4A-12, S4A-13, S4A-31. |
| 4 | Review state derived from `result_reviews` | No status column added to `test_results`. Derived by `wf4_all_latest_have` and the sample transitions. |
| 5 | QA review merged into M11 (`review_type = 'QA'`) | `wf_review_result` with `QA` and `TECHNICAL` and `FINAL` types. Enforces the chain: QA needs APPROVED_TECH, FINAL needs APPROVED_QA (S4A-14). |
| 6 | Revoke `authenticated` SELECT on `certificates`; read via `wf_*` | Done in 0040. Two web reads moved (§3). Test S4A-02. |
| 7 | M14 export: CSV first, PDF and XLSX deferred | 4A has no export. The ten reads return JSON rows. PDF/XLSX are `GAP-W4-RPT-PDF-XLSX`. CSV is a 4C-3 task. |
| 8 | AT-10 partial close in wave 4, stays PARTIAL | Result lock (S4A-29), amendment `version_no = 2` (S4A-28), audit_events UPDATE and DELETE refused (S4A-30). M15 pages stay wave 5. |
| 9 | Lab confirmation items labelled PROVISIONAL | Every M14 read returns `"provisional": true`. Derived-role permissions unchanged (DEC-36). |
| 10 | Schema decisions G4, G5, G6, G9, G10 | G4: `certificates.current_version` → integer, `certificate_versions.issued` → timestamptz (both tables had 0 rows). G5: decision CHECK. G6: `review_type`, `signature_id`, `result_version`, and a type-to-decision pairing CHECK. G9: **partial** unique index on effective approvals only (returns stay as history). G10: `revoke_reason` (≥ 15 characters after trim), `revoked_by`, `revoke_signature_id`, `deviation_id`, `capa_action_id`, with a CHECK that ties the revoke fields together. |

## 3. Access changes and web moves (required before the SELECT revoke)

- `git grep` found two direct reads of `certificates` in the source: the exec dashboard (`web/app/[locale]/dash/exec/page.tsx`) and the generic module viewer (`web/lib/modules.ts`, used by the module page and the dashboard count).
- Exec dashboard: now `supa.rpc("wf_coa_status_counts")`. The RPC allows the same five roles as the page (`LAB_DIRECTOR`, `QA_OFFICER`, `AUTH_APPROVER`, `AUDITOR`, `DEPT_MANAGER`).
- Certificates module: `rpc: "wf_list_coa_certificates"`, a new optional field on the module type, with `rowsFromRpc` mapping. The RPC allows `AUTH_APPROVER`, `QA_OFFICER`, `LAB_DIRECTOR`, `DEPT_MANAGER`, `AUDITOR`, `RECEPTION_OFFICER`.
- Behaviour change: other roles that hold the `view` permission now see an error state on that module, not an RLS-filtered list. No certificate rows exist today (`GAP-W4-EXEC-CERT-ROLE`).
- The remaining direct reads (`samples`, `test_requests`, `products`, and other module tables) are wave 1–3 tables and are unchanged.

## 4. Public verification grant (0041)

The owner's file allowed `anon` EXECUTE "only if needed", and asked for a server Route Handler where possible. Design chosen:

- `anon` has **no** EXECUTE on any wave-4 routine (test S4A-03 and S4A-22b).
- `wf_verify_coa_certificate` is granted to `service_role` (server only) and `authenticated`.
- The public QR page (4B) will call it from a server Route Handler with `service_role`. The function returns only `status`, `certificate_no`, `version_no`, `issued_at`, `revoked_at`, `content_hash_prefix` and `verified_at`. No sample, name or revoke reason (S4A-21). Rate limiting is still open (`GAP-W4-VERIFY-RATE-LIMIT`).

## 5. Functions created (wave 4, station 4A)

Internal (no app-role grant): `wf4_latest_results`, `wf4_sample_open_oos`, `wf4_assignments_incomplete`, `wf4_all_latest_have`, `wf4_reauth_check`, `wf4_aal`, `wf4_sign`.

App-callable (`authenticated`):

- Workflow: `wf_request_technical_review`, `wf_review_result`, `wf_amend_test_result`.
- CoA: `wf_issue_coa_certificate`, `wf_revoke_coa_certificate`, `wf_list_coa_certificates`, `wf_get_coa_certificate`, `wf_coa_status_counts`.
- Public (service_role only, see §4): `wf_verify_coa_certificate`.
- M14 reads: `wf_report_sample_intake`, `wf_report_sample_status`, `wf_report_tat`, `wf_report_oos`, `wf_report_qc`, `wf_report_productivity`, `wf_report_instrument_utilization`, `wf_report_reagent_consumption`, `wf_report_stability`, `wf_report_coa`.

Name clash check: `wf_list_coa` and `wf_record_coa` (standard CoA, 3C-4) are untouched. The new CoA-certificate names are distinct (owner §3).

## 6. Gates enforced in the database (owner §3)

| Gate | Where | Test |
|---|---|---|
| No self-review (`created_by` = reviewer) | `wf_review_result` | S4A-04 |
| No second review by the same person (SoD) | `wf_review_result` | (code path; not separately tested) |
| SUPER_ADMIN refused (BR-11); AUDITOR and other derived roles refused (DEC-58) | role lists in each function | S4A-05, S4A-06, S4A-07 |
| AT-07: no approval while an OOS case is open | `wf_review_result`, `wf_request_technical_review` | S4A-15 |
| AT-07 for CoA: no issue while an OOS case is open | `wf_issue_coa_certificate` | S4A-18 |
| Approval chain (QA needs TECH, FINAL needs QA) | `wf_review_result` | S4A-14 |
| No approval without a valid signature (re-auth, meaning) | `wf4_sign` | S4A-09, S4A-10, S4A-12 |
| CoA only for an Approved sample with all results FINAL-approved | `wf_issue_coa_certificate` | S4A-17, S4A-23 |
| AT-10: approved result locked; active CoA locks amendment | `wf_amend_test_result`, `trg_test_results_no_update` | S4A-25, S4A-28, S4A-29 |
| Reason ≥ 15 characters (amend and revoke) | functions and `ck_cv_revoke` | S4A-24, S4A-26, S4A-34 |
| DEC-14: audit_events append-only | existing trigger | S4A-30 |
| DEC-13 / DEC-09: e-signatures and reviews append-only | `trg_esig_append_only`, `trg_result_reviews_append_only` | S4A-31 |
| DEC-67: no direct privilege for app roles on M11/M12 tables | revokes in 0040 | S4A-01, S4A-02, S4A-38 |

## 7. Decisions made in 4A beyond the owner's list (please confirm)

1. **`REJECTED_QA` and `RETURNED`** both move the sample back to `In_Testing` (`GAP-W4-REJECTED-QA-SEMANTICS`).
2. **`LAB_DIRECTOR` cannot approve** in 4A. No delegation table exists, so the "valid independent delegation" in the plan is not built (`GAP-W4-DELEGATION-MODEL`).
3. **Amendment is QA_OFFICER only**, signed with the meaning "Quality Approval".
4. **`test_results` UPDATE is refused, DELETE is not.** Integrity fixtures (`TEST-F1%`) are deleted by the existing suite, so a full append-only trigger would break it (`GAP-W4-RESULT-FIXTURE-DELETE`).
5. **Reports:** ANALYST is refused on all ten. DEPT_MANAGER does not see per-analyst productivity, and the other reports are organisation-wide counts (`GAP-W4-REPORT-DEPT-SCOPE`).
6. **Migration ledger:** `supabase_migrations.schema_migrations` is not maintained for waves 3 and 4. No ledger row was added (`GAP-W4-MIGRATION-LEDGER`). A row I attempted with the wrong version key did not persist.
7. **Token generation** uses `gen_random_uuid()` because `pgcrypto` is not installed. Correction (DEC-86): each `gen_random_uuid()` gives 122 random bits, and the token is built from two of them, so the entropy is about 122 bits, not 256 and not the 32 random bytes of the owner's specification. Upgrade tracked as `GAP-W4-TOKEN-ENTROPY` (pre-production blocker). `0040` is applied and is not edited; its SQL comment still says 256 bits and is corrected here.

## 8. Known limits (not closed in 4A)

- No PDF, no QR image, no storage (4B / 4C-2).
- No API routes (`/api/v1/wf4/`) and no UI screens for M11, M12 or M14 (4B, 4C).
- AT-07, AT-09, AT-10, AT-11 and AT-12 are **DB-proven only**. They are not counted as PASS in the AT matrix until the UI and API stations and the close.
- The browser has not been used for the changed exec dashboard or certificates module (`GAP-W4-UI-BROWSER`). Smoke does not cover these pages.
- Demo accounts have no TOTP, so `aal2` is not enforced (`GAP-W4-MFA-DEMO-ENROLLMENT`).

## 9. Fixture rows left in the live database (DEC-09)

Three live runs of the 4A tests left data (one standalone run and two full-suite runs; the dry runs rolled back): 6 `SIMULATED-4A-*` samples, 3 CoA certificates, 3 revoked versions, 18 e-signatures, 9 review rows, 6 OOS fixture rows. The `wave4_controls` row `require_mfa_aal2` is `false`. No physical delete was run (DEC-09). Owner may ask for cleanup later.

## 10. Stop

4A is closed. Next station is **4B** (API `/api/v1/wf4/`). It starts only after the owner reviews this report and answers §7. No `0042` migration was written.
