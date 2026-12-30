# Wave 2, Station 2C-4: final Wave 2 gates, UI evidence, OQ roll-up (PENDING_WAVE)

Owner file: `عمل ممتاز ومنضب (7).txt`. Scope: 2C-4 browser tests, regenerate the report, commit and push to `staging/wave-2`, then stop before `origin/main`.
Status: **Wave 2 is NOT closed.** AT-03 remains PARTIAL (no UI test passed). AT-04 and AT-05 are PARTIAL because of skipped fixme items in other specs tagged to them. GAP-W1-UI-FORM-E2E is PARTIAL (one Wave 1 form covered).
Signed-off: **no.** QA_SignOff is empty and no third-party sign-off is recorded (DEC-49). Baseline `2026-12-28` is intact.

## 1. Gates (live Supabase, Vercel, local build)

| Gate | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` | PASS (exit 0) | `/home/user/work/s2c4_tsc.txt` |
| `next build` | PASS (exit 0) | `/home/user/work/s2c4_build.log` |
| Smoke (`web/tests/smoke.mjs`) | **33/33 PASS** | `/home/user/work/s2c4_smoke.txt` |
| Page-by-role (58 pages x 6 roles) | 348 checks, **0 real mismatches**. The 6 flagged rows are PG-AUTH-LOGIN returning 307 for signed-in users, which is expected and not a gate failure. | `/home/user/work/s2c4_pages.txt` |
| Load / access check (58 pages, 6 roles) | 138 checks, **0 mismatches** | `/home/user/work/s2c4_load.txt` |
| oq-api, gated (`RUN_MUTATING_OQ=1`) | **PASS 61, SKIPPED 22, FAIL 0**. Output `tests/evidence/oq-latest/api-results.json` | `/home/user/work/s2c4_oq_api_gated.txt` |
| oq-api, ungated (`--out=`) | **PASS 50, SKIPPED 31, FAIL 0**. Separate output, so gated evidence is untouched | `/home/user/work/oq-check/api-results-2c4-ungated.json` |

## 2. DB suites (live project, read through the Management API)

| Suite | Rows | FAIL |
|---|---|---|
| RLS (`rls_tests.sql`) | 25 | 0 |
| Integrity + Wave 1 (`integrity_tests.sql`, `wave1_tests.sql`) | 64 | 0 |
| Wave 2, 2A + 2B (`wave2_tests.sql`) | 31 | 0 |
| Station 2C (`station2c_tests.sql`) | 16 | 0 |
| Station 2C-2 (`station2c2_tests.sql`) | 4 | 0 |
| Station 2C-3 (`station2c3_tests.sql`) | 4 | 0 |
| OQ DB checks (`oq_db_checks.sql`) | 44 | 0 |

Raw output: `/home/user/work/s2c4_db_suites_final.json` and `/home/user/work/s2c4_db_extra.json`. The 2C-2 and 2C-3 suites were run by a separate script because `tools/run_db_suites.py` does not cover them.

### Test-harness cleanup (no leftover test functions in the live DB)

Before cleanup, `anon` and `authenticated` could execute these SECURITY INVOKER harness functions in the live database (a finding, now fixed): `rls_test_count(uuid, text)`, `run_db_integrity_tests`, `run_rls_tests`, `run_rls_tests_0017`, `run_wave1_db_tests`, `run_wave2_db_tests`, `run_station2c_db_tests`, `run_station2c2_db_tests`, `run_station2c3_db_tests`. All were dropped after their suites ran with 0 FAIL. `test_results_validate` is a trigger function and was kept. The `wf_*` product functions were kept. Verified: no `run_*` or `rls_test_count` routines remain. The `tests/db/*.sql` files reinstall the harness for the next run.

Note for the next run: each harness file must be executed again before its suite runs. The runner (`tools/run_db_suites.py`) does not install them.

## 3. UI form evidence (Playwright, gated, SIMULATED, prefix `OQ-W1-20261230-…`)

Specs: `web/tests/e2e/oq/08-ui-forms-wave1-wave2.spec.ts` (new). Helper personas added: `trainco`, `instoff`. Real clicks and submits through the React forms. Form feedback is read from `role="status"` or `role="alert"` regions, excluding Next.js's empty route announcer.

| Spec | Outcome | Evidence |
|---|---|---|
| GAP-W1-UI-FORM-E2E: W1 registration form, reception saves a request; a too-short reason is refused and shown (VALIDATION) | **PASS** (2 steps) | `w1-OQ-W1-20261230-1805.json` |
| AT-05 UI: self-assessment refused (SELF_ASSESSMENT); another analyst's assessment saved; self method authorization refused (SELF_AUTHORIZATION); self instrument authorization refused (SELF_AUTHORIZATION, run as INSTRUMENT_OFFICER on own id) | **PASS** (4 steps) | `w1-OQ-W1-20261230-1805.json` |
| AT-04 UI: a SIMULATED instrument is registered; a FAIL calibration with certificate is recorded; the register shows the instrument out of service | **PASS** (3 steps) | `w1-OQ-W1-20261230-1805.json` |
| AT-03 UI: department manager assigns a test to a sample through the form | **OPEN (skipped, reason OPEN)**. The live samples are `Received` (20), `Assigned` (1), `On_Hold` (5) and `Rejected` (6). None is `Registered`, and assignment requires `Registered` or `Assigned` (SAMPLE_NOT_ASSIGNABLE is the correct refusal). The accession steps to `Registered` have not been run as an OQ step yet. | Screenshot not produced. `aborted-attempts/` holds the two earlier runs that recorded this as FAIL. |

Final full gated Playwright run (`npx playwright test tests/e2e`, `RUN_MUTATING_OQ=1`): **27 passed, 29 skipped, 0 failed**. The 29 skips are 28 `test.fixme` skeletons (NOT_IN_DEMO, DEFERRED or NO_TEST_ACCOUNT, as in earlier stations) plus the AT-03 OPEN skip. Output: `/home/user/work/s2c4_ui_full3.txt`.

Evidence folder: `tests/evidence/oq-latest/`. Screenshots: `artifacts/ui-w1-registration-refusal.png`, `artifacts/ui-at05-refusals.png`, `artifacts/ui-at04-out-of-service.png`. Superseded attempts: `aborted-attempts/README.md`.

Roll-up note: the OQ roll-up labels the AT-03 skip as `NOT_IN_DEMO` (its tag logic), while the spec reason is `OPEN`. The status is PARTIAL either way. Treat the label as imprecise.

## 4. Scope reconciliation

- **2B page and route count.** The 2B report said 18 route files in section 1 and 17 in section 8. Section 2 of the same report lists 18 routes, and the total (30 under `/api/v1`, 12 pre-existing) agrees with 18. Section 8 is corrected to 18. Git cannot split 2A-2C-3 by station (one backup commit), so the 2B figure is taken from the report's own route table.
- **Data dictionary (0020-0025).** Corrected from the 2C-4 grep of the migrations: 0 new tables; 15 `create policy` statements (was 14); 36 distinct `public.wf_*` functions (was 41; 44 definitions including redefinitions); columns `requesters.active` (0023) and `test_runs.instrument_id` (0020).
- **AT-03/04/05 traceability.** `docs/REQUIREMENTS_TRACEABILITY.md` and `docs/architecture/AT_COVERAGE_MAP.csv` now show the 2C-4 status.

## 5. OQ roll-up (PENDING_WAVE)

Generated by `tools/oq_report.py` from live DB checks (44), API results (83) and E2E results (56). Output: `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md` and `docs/architecture/AT_COVERAGE_MAP_WAVE2_2C4.csv`. The 1C files (`OQ_RUN_STATION_1C.md`, `AT_COVERAGE_MAP_STATION_1C.csv`) are restored from git, unchanged.

Counts: PASS 3 (AT-02, AT-13, AT-31), PARTIAL 23, PENDING_WAVE 6 (AT-08, AT-11, AT-12, AT-19, AT-21, AT-25), DEFERRED 2 (AT-14, AT-34). Total 34.

Baseline and sign-off: the baseline `2026-12-28` is intact, `QA_SignOff` is empty, and no third-party sign-off is recorded (DEC-49).

## 6. Not done / open (Wave 2 stays open)

1. **AT-03 UI** needs a `Registered` sample. Run the accession steps (Received to Registered) as an OQ step, then rerun the spec. Until then AT-03 stays PARTIAL.
2. **GAP-W1-UI-FORM-E2E** covers the Wave 1 registration form only. The other Wave 1 forms are not yet clicked through.
3. **AT-04 and AT-05** are PARTIAL because other specs tagged to them still have fixme items (for example `02-testing-instruments-training.spec.ts`).
4. **Ungated OQ and test data.** Gated runs left SIMULATED rows in the live DB (for example OQ-W1-20261230-* requests, instruments and calibrations). They are tagged SIMULATED and are not removed. Each carries a run prefix.
5. **Third-party sign-offs** (Operations, QA, IT, Security) are not recorded (DEC-49).
6. **Vercel production** is not touched. `origin/main` is not touched.

## 7. Push

Branch `staging/wave-2`. Pre-push gate: secret scan (0 hits required), excluded files (`web/AGENTS.md`, `.env*`, `test_accounts_credentials.txt`, keys), `tsc` PASS. SHA and preview URL are recorded in `docs/SESSION_HANDOFF.md`.
