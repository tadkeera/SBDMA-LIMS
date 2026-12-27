# Phase 9 report: Tests and bug fixes (MBS V1.1 §33, phase 9)

Status: **IN PROGRESS. Not a gate pass.** Started 2026-12-27 (DEC-54) after Phase 8 approval (DEC-52).

## 1. Test battery (run 2026-12-27, after Next 16.5.3)
| Suite | Result | Source |
|---|---|---|
| Database integrity | 31/31 PASS (T-DB-01..21, T-RBAC-01..07, T-SEC-01..02) | `public.run_db_integrity_tests()` |
| Database RLS | 14/14 PASS (T-RLS-01..14) | `public.run_rls_tests()` |
| Web smoke | 25/25 PASS (T-APP-01..25) | `web/tests/smoke.mjs` |
| Protected-page timing | PASS (T-PERF-01, NFR-01 target 2.5 s, single user) | `web/tests/perf-auth.mjs` |
| TypeScript | PASS | `tsc --noEmit` |
| Production dependency audit | 0 vulnerabilities | `npm audit --omit=dev` |
| Web server log during tests | no errors or warnings | `next start` log |

Simulated data check: 4 SIMULATED test results present; 1 synthetic sample (DEMO-S-0001).

## 2. Defects found in this phase
- **Test defect (fixed):** the first timing check used a 2 s threshold that was not in the MBS. Corrected to NFR-01 (2.5 s). No product defect found.
- No product defect was found by the battery in this run.

## 3. Open for Phase 9 (not done)
- **Acceptance tests:** the MBS lists 34 acceptance tests (AT-01..34). The battery above covers only part of them. A mapping from AT-xx to the executed tests is still needed. No claim of full coverage is made.
- **Restore test AT-14:** deferred with the backup (owner postponed).
- **Negative tests for the new lab-review page:** only a presence check (T-APP-25).
- **Browser end-to-end tests:** not run; the smoke suite uses HTTP only.
- **Middleware to proxy rename:** postponed to the final phase (DEC-53).

## 4. Next steps
1. Map AT-01..34 to the executed tests (what is covered, what is not).
2. Add negative tests for the RBAC screens and the lab-review page.
3. Owner approves Phase 9 exit after the mapping; the gate is not claimed here.
