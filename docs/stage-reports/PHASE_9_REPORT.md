# Phase 9 Report: Tests and Bug Fixes (MBS §33, phase 9)

**Status: CLOSED for the Demo Baseline scope only (owner decision DEC-63, 2026-12-28).**
This closure is **not** a production release authorization. Production gate remains conditional on: lab replies (DEC-36 and F5/F8 items), the four sign-offs (DEC-49), building the write flows, and executing AT-14 and AT-34 (DEC-55).

## 0. Closure record (2026-12-28)
- Basis: all executed tests pass. Database integrity 39/39, RLS 14/14, web smoke 26/26 (after the `middleware` to `proxy` rename, DEC-63), OQ API 9 pass and 28 skipped with reasons, OQ browser 7 pass and 33 skipped with reasons. Zero FAIL in the OQ baseline run.
- Product defects: the executed battery found **0 product defects**. The only defects found in this phase were in test design (see §2) and were fixed.
- Acceptance coverage is not complete: the OQ baseline roll-up is PASS 1, PARTIAL 22, SKIPPED (NOT_IN_DEMO) 9, DEFERRED 2 (`docs/validation/OQ_BASELINE_RUN_2026-12-28.md`). Skipped tests are never counted as passed.
- Carried to the production gate: see the restriction in DEC-63.


Status: **IN PROGRESS. Not a gate pass.** Started 2026-12-27 (DEC-54) after Phase 8 approval (DEC-52).

## 1. Test battery (run 2026-12-27, after Next 16.5.3)
| Suite | Result | Source |
|---|---|---|
| Database integrity | 32/32 PASS (T-DB-01..22, T-RBAC-01..07, T-SEC-01..02) | `public.run_db_integrity_tests()` |
| Database RLS | 14/14 PASS (T-RLS-01..14) | `public.run_rls_tests()` |
| Web smoke | 26/26 PASS (T-APP-01..26) | `web/tests/smoke.mjs` |
| Protected-page timing | PASS (T-PERF-01, NFR-01 target 2.5 s, single user) | `web/tests/perf-auth.mjs` |
| TypeScript | PASS | `tsc --noEmit` |
| Production dependency audit | 0 vulnerabilities | `npm audit --omit=dev` |
| Web server log during tests | no errors or warnings | `next start` log |

Simulated data check: 4 SIMULATED test results present; 1 synthetic sample (DEMO-S-0001).

## 1b. Acceptance test mapping (MBS AT-01..AT-34)
Source: `docs/architecture/AT_COVERAGE_MAP.csv` (34 rows, one per AT).
| Status | Count | Meaning |
|---|---|---|
| COVERED | 3 | AT-13, AT-31, AT-33 (database and web tests exist) |
| PARTIAL | 4 | AT-01, AT-09, AT-10, AT-24 (one related check, not the whole test) |
| DEFERRED | 2 | AT-14 (restore, with backup), AT-34 (portability PoC, Phase 12) |
| NOT_IN_DEMO | 25 | The feature has no write flow or logic in the Demo (DEC-37). No test can pass yet. |

New in this phase: T-DB-22 (AT-31, custody events cannot be updated; the test inserts one row and rolls it back, so the custody table stays empty) and T-APP-26 (anonymous access to the lab review page is redirected).

## 2. Defects found in this phase
- **Test defect (fixed):** the first timing check used a 2 s threshold that was not in the MBS. Corrected to NFR-01 (2.5 s). No product defect found.
- No product defect was found by the battery in this run.

## 3. Open for Phase 9 (not done)
- **Acceptance tests:** 3 of 34 are covered, 4 partly, 25 are not in the Demo. This is the honest status; no claim of full coverage is made.
- **Restore test AT-14:** deferred with the backup (owner postponed).
- **Negative tests for the lab-review page:** anonymous access (T-APP-26) and the pending-status check (T-APP-25) exist. No role-specific test is needed because the page is open to any signed-in user.
- **Browser end-to-end tests:** not run; the smoke suite uses HTTP only.
- **Middleware to proxy rename:** postponed to the final phase (DEC-53).

## 4. Next steps
1. Owner decides whether the 25 NOT_IN_DEMO acceptance tests are in Demo scope (they need write flows, which DEC-37 excluded) or are deferred to post-Demo.
2. Owner decides the handling of AT-14 and AT-34 (backup postponed).
3. Owner approves Phase 9 exit after that decision; the gate is not claimed here.
