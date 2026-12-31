# Wave 4 Station 4C-1 close report (M11: review, approval, e-signature)

Status: **built and tested; pending owner review.** Not committed or pushed at the time of writing (see "Delivery" below).
Scope: Directive 22, 4C-1 only. Stop before 4C-2.
Decisions: DEC-87 in `docs/PROJECT_DECISIONS.md`. Gaps: `docs/REQUIREMENTS_GAP_REGISTER.md`.

## 1. Scope delivered

| Item | Result |
|---|---|
| `PG-REV-INBOX` `/rev/inbox` | Built. Review queue read through `wf_list_review_queue` (migration `0043`). |
| `PG-REV-TECH` `/rev/tech` | Built. Technical review decision. |
| `PG-REV-APPROVAL` `/rev/approval` | Built. Final approval list. Blocked when an OOS case is open. |
| `PG-REV-SIGN` `/rev/sign` | Built. Re-entry of password (e-signature). Invalid link state when opened without a sample/result link. |
| `PG-QLT-QA-REVIEW` `/qlt/qa-review` | Activated as the `QA_OFFICER` decision path (`review_type = QA`, DEC-85 §5). |
| Registration | `web/lib/w1/pages.ts`, `web/lib/nav.ts`, `web/lib/page-manifest.json`. |
| Locales | `ar` (RTL) and `en` (LTR). Direction checked on every role matrix row. |
| States | Loading (`rev/loading.tsx`, `qlt/qa-review/loading.tsx`), empty, error, blocked (verified in the browser matrix where fixtures allow). |
| Migration | `supabase/migrations/0043_wave4_4c1_review_reads.sql`. Dry run in `BEGIN…ROLLBACK` (`tests/evidence/w4-4c1/migration_0043_dry_run.log`), then live apply (`migration_0043_live.log`). Grants: `execute` on the two read functions only, which enforce their own role gates (same pattern as 0038 and 0042). No table grants to `authenticated`. `0001`–`0042` not edited. |
| Reads | `GET /api/v1/wf4/review/queue`, `GET /api/v1/wf4/samples/{id}/review`. |
| Fixes | `dash/exec` deviation card role-aware (`GAP-W4-DASH-DEV-ROLE`). Review links carry the page locale (English pages had redirected to Arabic). |
| Server-only | `web/lib/server/wf4.ts` starts with `import "server-only"` (`server-only` 0.0.1, exact). Smoke T-APP-17 checks it (DEC-87 §1). |

## 2. Browser evidence (tag `SIMULATED-4C1`)

Fixture set used for the final run: `SIMULATED-4C1-20261231220128` (`tests/evidence/w4-4c1/fixtures_4c1.json`).

| Check | Result | Evidence |
|---|---|---|
| AT-09 full click-through: request, technical review, QA review, final approval, sign | **23/23 steps passed** | `review_flow_4c1.json`, `playwright_4c1_final.log` |
| Refusals shown in UI: wrong password, `REAUTH_REQUIRED`, `SELF_REVIEW_FORBIDDEN`, `SOD_PRIOR_REVIEWER`, `OOS_OPEN` | Asserted in the spec | `web/tests/e2e/w4-4c1/review-flow.spec.ts` |
| AT-10 part: amendment creates `version_no = 2`; reason under 15 characters refused | Spec asserts both. Amended sample observed in `Under_Technical_Review`. **Not confirmed as expected behaviour** (`GAP-W4-AMEND-REREVIEW`). | `review_flow_4c1.json` |
| AT-07 `M11` part: approval blocked while OOS is open (UI "Approval is blocked" and server refusal) | Passed in the review flow | `review_flow_4c1.json` |
| QA approval | Review row `APPROVED_QA`; sample status stays `Under_QA_Review` by design (0040). | `review_flow_4c1.json` |
| Role matrix: 9 personas × 7 screens × `ar`/`en` | **126 rows. 0 `/rest/v1/` requests in every row. Direction correct in every row.** | `role_matrix_4c1.json` (matrix-only rerun, `playwright_4c1_matrix_final.log`, 1 passed, 8.7 min) |

Role matrix outcomes (126 rows): `forbidden` 60, `rendered` 52, `module_error` 8, `rendered_invalid_link_error` 6.

- `forbidden`: the page refuses the role (expected for roles outside the page's list).
- `rendered`: the page renders for an allowed role.
- `module_error`: the certificates module shows its load error for SUPER_ADMIN, ANALYST, TRAINING_COORDINATOR and TECH_REVIEWER in both locales. Those roles are not in the certificates list. **Owner to confirm the role list** (`GAP-W4-EXEC-CERT-ROLE`).
- `rendered_invalid_link_error`: `/rev/sign` opened without a sample or result link, for the three signing roles, in both locales. The page correctly shows "This signature link is not valid." Expected.

Earlier detector note: the first matrix pass counted certificates as "rendered" for all nine personas, because the module error is plain text, not `role="alert"`. The detector now also matches the module error text (`module_error` outcome). The rerun above is the valid result.

## 3. Gates (DEC-72)

| Gate | Result | Evidence |
|---|---|---|
| Port 3000 killed by pid before tests | **Not done as DEC-72 requires.** Smoke and `oq-api` ran against the running final build (`next start`, pid 465526) on port 3000, which was not restarted for the gate runs. The Playwright config (`web/playwright.4c1.config.ts`) has no web server entry; it used the server already on port 3000. Gap: recorded here; repeat the gate sequence from a fresh kill if the owner requires it. | session log |
| `tsc --noEmit` | exit 0 | last run after final edits |
| `next build` | exit 0 (final) | `next_build_4c1_final2.log` |
| Smoke | **33/33 passed** (includes T-APP-17) | `smoke_4c1.log` |
| DB suites (full, all listed suites) | 0 failures; 269 checks, all `passed: true`. AT-33 and derived-roles checks PASS (T-DB-31, T-DB-42, T-DB-50, T-DB-51, W3CL-01, W3CL-02). station4a 40/40. oq_db_checks 36 PASS, 0 FAIL. | `db_suites_4c1.json`, `db_suites_4c1.log` |
| `oq-api` ungated | PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0 (same as 4B) | `oq_api_ungated.log`, `oq_api_ungated.json` |
| `oq-api` gated (`RUN_MUTATING_OQ=1`) | PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0 (same as 4B) | `oq_api_gated.log`, `oq_api_gated.json` |
| Output paths | Both runs used `--out` under `tests/evidence/w4-4c1/`. `oq-latest` not written. | |
| Playwright | Review flow 23/23; role matrix pass (above). | `playwright_4c1_final.log`, `playwright_4c1_matrix_final.log` |
| Secret scan | **0 hits** in every category, 68 text files | `secret_scan_4c1.log` |
| `git status` (protected trees) | No changes under `tests/evidence/oq-latest`, `oq-ungated`, `oq-w3-gated`, `w3-*`, `w4-4a`, `w4-4b`; no changes to migrations `0001`–`0042`. Only `0043` is new. `oq-latest`, `1C` and `2026-12-28` evidence untouched. | `git status --short` |

Notes on the gates:
- The `oq-api` gated run wrote to the 4C-1 evidence path, not to `oq-latest`.
- Credentials and tokens were read by helper scripts only. No output of either file was printed.

## 4. Non-deleted `SIMULATED-4C1` IDs (DEC-09, nothing deleted)

Samples (24), across eight fixture sets. All are in the database with the status shown.

Set `20261231210540`: `-A` Under_Technical_Review, `-B` Under_Technical_Review, `-C` Under_Technical_Review
Set `20261231212912`: `-A` Under_QA_Review, `-B` Under_QA_Review, `-C` Under_Technical_Review
Set `20261231213042`: `-A` Under_Technical_Review, `-B` Under_QA_Review, `-C` Under_Technical_Review
Set `20261231213355`: `-A`, `-B`, `-C` Under_Technical_Review
Set `20261231213525`: `-A`, `-B`, `-C` Under_Technical_Review
Set `20261231213756`: `-A` Under_QA_Review, `-B` Under_QA_Review, `-C` Under_Technical_Review
Set `20261231213936`: `-A` Under_Technical_Review, `-B` Under_QA_Review, `-C` Under_Technical_Review
Set `20261231220128` (final run): `-A` Under_Technical_Review, `-B` Under_QA_Review, `-C` Under_Technical_Review

Full IDs are `SIMULATED-4C1-<set>-<letter>`. Also: 3 OOS cases on these samples (fixture data, not deleted). Set `20261231212912` run 2 superseded fixtures are kept as `fixtures_4c1_superseded_*.json`. No `SIMULATED-4C1` sample is in `In_Testing`.

Superseded run logs (`playwright_4c1_run1..8.log`, `playwright_4c1_matrix*.log`) and fixtures are kept for traceability.

Earlier-station fixture leftovers are unchanged: `SIMULATED-4A` and `SIMULATED-4B` rows kept (DEC-09).

## 5. Acceptance status (no change to PASS claims)

| AT | Status after 4C-1 |
|---|---|
| AT-07 | Partial. `M11` part passed (approval blocked by open OOS). Full AT-07 stays **not PASS** until 4C-2 (CoA) and wave 4 close. |
| AT-09 | Full review click-through passed (23/23). Stays **not PASS** until the wave 4 close. |
| AT-10 | Part passed (`version_no = 2`; reason ≥15). Post-amendment status `Under_Technical_Review` observed, not confirmed. Stays **PARTIAL** until M15 (wave 5) as before. |
| AT-11, AT-12 | Not PASS. Owned by 4C-2 and 4C-3. |

## 6. Open items and gaps (not closed by 4C-1)

- `GAP-W4-UI-BROWSER`: closed for the 4C-1 scope (certificates and exec checked in the role matrix). The certificates role list is still a decision (`GAP-W4-EXEC-CERT-ROLE`).
- `GAP-W4-EXEC-CERT-ROLE` (decision): four personas see the certificates load error. Owner to confirm.
- `GAP-W4-AMEND-REREVIEW` (decision): an amendment returns the sample to technical review. Owner to confirm.
- `GAP-W4-SHELL-H1` (low): the shell and page each render an `h1`. Pre-existing from wave 1.
- `GAP-W4-REVIEW-EMPTY-STATE` (low): the empty state exists in code but is not triggered by the browser tests.
- Pre-production blockers, none blocks 4C (DEC-87 §4): `GAP-W4-TOKEN-ENTROPY`, `GAP-W4-RESULT-FIXTURE-DELETE`, `GAP-W4-MFA-DEMO-ENROLLMENT`, `GAP-W4-COA-STORAGE`, `GAP-W4-VERIFY-RATE-LIMIT`, `GAP-W4-CRED-EXPOSURE`.
- `GAP-W4-AUTH-FLAKE`: open. No claim is made that it is fixed.
- `require_mfa_aal2` stays `false` in the demo (Directive 21).

## 7. Delivery

- Commit and push only to `origin/staging/wave-4`. `origin/main` stays `a571026`. No change to `main` or the Ignored Build Step.
- Vercel READY check for the pushed SHA: recorded in `docs/SESSION_HANDOFF.md` once confirmed.

## 8. Stop

Stop here. 4C-2 (CoA) starts only after owner review of this report.
