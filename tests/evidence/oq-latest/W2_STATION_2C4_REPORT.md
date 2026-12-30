# Wave 2, Station 2C-4 (2C-4b closure): final Wave 2 gates, UI evidence, OQ roll-up (PENDING_WAVE)

Owner files: `عمل ممتاز ومنضب (7).txt` (scope, stop before `main`), `(8).txt` (2C-4b on `staging/wave-2` first), and `(9).txt` (no direct grant for evidence; read function in migration 0026; full checks; stop before `main`).
Status: **Wave 2 is NOT closed.** It stays `PENDING_WAVE`. No QA sign-off, no third-party sign-off (DEC-49). `QA_SignOff` is empty. Baseline `2026-12-28` is intact. Nothing has been merged to `origin/main`.

Evidence folder: `tests/evidence/oq-latest/`. Gate logs: `/home/user/work/s2c4b_*.txt` (and `.log`/`.json`).

## 1. Gates (local build, live Supabase, run in this station)

| Gate | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` | PASS (exit 0) | `/home/user/work/s2c4b_tsc_0026b.txt` |
| `next build` | PASS (exit 0) | `/home/user/work/s2c4b_build5.log` |
| Smoke (`web/tests/smoke.mjs`) | **33/33 PASS** | `/home/user/work/s2c4b_smoke3.txt` |
| Page-by-role (58 pages x 6 roles) | 348 checks. The 6 flagged rows are PG-AUTH-LOGIN returning 307 for signed-in users (expected; not a gate failure). | `/home/user/work/s2c4b_pages3.txt` |
| Load / access check (58 pages, 6 roles) | 138 checks, **0 mismatches** | `/home/user/work/s2c4b_load3.txt` |
| oq-api, gated (`RUN_MUTATING_OQ=1`) | **PASS 61, SKIPPED 22, FAIL 0** | `/home/user/work/s2c4b_api_gated3.txt`; `tests/evidence/oq-latest/api-results.json` |
| oq-api, ungated (`--out=`) | **PASS 50, SKIPPED 31, FAIL 0**. Separate output; gated evidence untouched. | `/home/user/work/oq-check/api-results-2c4b-ungated.json` |
| Full gated Playwright (`npx playwright test`, `RUN_MUTATING_OQ=1`, configured reporters) | **32 passed, 28 skipped, 0 failed** | `/home/user/work/s2c4b_ui_full_final5.txt`; `tests/evidence/oq-latest/e2e-results.json` |
| Spec 09 gated (5 tests) | **5 passed** | `/home/user/work/s2c4b_09_run26.txt` |
| Secret scan (pre-push) | 0 blocking hits (see section 7) | |

## 2. DB suites (live project, through the Management API)

`tools/run_db_suites.py` installs each harness file, runs it, and drops its routines in the same run. The OQ catalog checks run after the drop.

| Suite | Rows | PASS | FAIL |
|---|---|---|---|
| RLS (`rls_tests.sql`) | 25 | 25 | 0 |
| Integrity + Wave 1 (`integrity_tests.sql`, `wave1_tests.sql`) | 64 | 64 | 0 |
| Wave 2, 2A + 2B (`wave2_tests.sql`) | 31 | 31 | 0 |
| Station 2C (`station2c_tests.sql`) | 16 | 16 | 0 |
| Station 2C-2 (`station2c2_tests.sql`) | 4 | 4 | 0 |
| Station 2C-3 (`station2c3_tests.sql`) | 4 | 4 | 0 |
| Station 2C-4b (`station2c4b_tests.sql`, evidence read, migration 0026) | 5 | 5 | 0 |
| OQ DB checks (`oq_db_checks.sql`) | 45 | 36 | 0 (9 SKIPPED, no DB-layer check exists for them) |

Raw output: `/home/user/work/s2c4b_db_suites3.json` (run after migration 0026 was applied).

### Harness cleanup and permanent check

- After the run, `public` has **0** `run_*`, `rls_test*` or `w1_*` routines. Verified live (`harness_drop` routines=13, all dropped).
- Check `AT-33 / no_exposed_test_functions` in `tests/db/oq_db_checks.sql`: counts test-only routines (`run_*_tests`, `rls_test_count`) that `anon` or `authenticated` can execute. Expected 0. Result: **PASS**.

## 3. UI evidence (Playwright, gated, SIMULATED, prefix `OQ-W1-20261230-…`)

Specs: `web/tests/e2e/oq/09-ui-wave1-closure.spec.ts` (5 tests). `web/tests/e2e/oq/08-ui-forms-wave1-wave2.spec.ts` (registration, AT-05, AT-04). Real clicks and submits through the React forms. Every state change is then checked in the database through the signed-in user's token (RLS).

Fresh samples: a test that needs a `Received` sample creates one through the UI (request form, submit on the list, intake form).

| Test (AT ID) | What the UI did (DB verified where stated) | Scope status |
|---|---|---|
| AT-02 UI accession | Received -> Under_Accession -> Accepted -> Registered. A blocked acceptance (`valid_container`) is refused and shown; the next fresh sample is accepted. | PARTIAL (other AT-02 steps are in the gated API/DB tests only) |
| AT-32 UI reject | Illegal Received -> Rejected refused and shown (status unchanged). Under_Accession -> Rejected with a reason. | PARTIAL (hold and other AT-32 steps not in UI) |
| AT-30 UI custody | Handover from reception to the analyst through the form. The analyst acknowledges the card of that sample. Acknowledgement row checked. | PARTIAL (correction and chain steps in gated API/DB only) |
| AT-01 UI evidence | PNG uploaded through the evidence form; the form reports the SHA-256; the card is reloaded and the uploaded document is listed (read through `wf_list_sample_evidence`, migration 0026). | **PASS for this scope** (GAP-W1-EVIDENCE-LIST closed). AT-01 as a whole stays PARTIAL: other steps are in the gated API/DB tests. |
| AT-01 UI registration (08) | Request saved through the form; too-short reason refused and shown (VALIDATION). | PARTIAL (AT-01 read/intake flows elsewhere) |
| AT-05 UI (08) | Self-assessment refused; another analyst's assessment saved; self method and instrument authorization refused (run as INSTRUMENT_OFFICER for the instrument step). | PARTIAL |
| AT-04 UI (08) | Instrument registered; FAIL calibration with certificate recorded; register shows the instrument out of service. | PARTIAL |
| AT-03 UI (09) | Refused on draft specification (`SIM-W2-v2-DRAFT`); refused on draft method; accepted with `SIM-W2-v1` and the approved specification. Sample and analyst IDs shown on the page and stored (DB verified). | PARTIAL (test-result entry, queue and Wave 3 pages pending) |

The 28 skips are `test.fixme` skeletons (NOT_IN_DEMO, DEFERRED, NO_TEST_ACCOUNT or PENDING_WAVE).

Gated evidence files: `w1-OQ-W1-20261230-2028.json` is the final complete run (57 entries, 0 failed). Earlier complete runs are kept in `aborted-attempts/` (see its README). Screenshots: `artifacts/ui-w1-accession-registered.png`, `artifacts/ui-w1-evidence-upload.png`, `artifacts/ui-at03-assign.png`, `artifacts/ui-at04-out-of-service.png`, `artifacts/ui-at05-refusals.png`, `artifacts/ui-w1-registration-refusal.png`.

## 4. Skip classification and roll-up (`tools/oq_report.py`)

- `cls_skip` mapped every reason except DEFERRED and NO_TEST_ACCOUNT to NOT_IN_DEMO. Fixed: each known prefix (`DEFERRED`, `NO_TEST_ACCOUNT`, `NOT_IN_DEMO`, `PENDING_WAVE`, `OPEN`) is its own class. Anything else is `UNCLASSIFIED` and rolls up as `OPEN`.
- Roll-up now: **PASS 2, PARTIAL 24, PENDING_WAVE 6, DEFERRED 2**. Items: DB 45, API 83, E2E 60. The AT-01 UI evidence item is now PASS.
- AT-01, AT-02, AT-03, AT-04, AT-05, AT-30, AT-32 stay PARTIAL as a whole (other steps are gated API/DB or Wave 3).
- Outputs: `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md`, `docs/architecture/AT_COVERAGE_MAP_WAVE2_2C4.csv`. The 1C files were restored with `git checkout`. Baseline `2026-12-28` untouched.

## 5. Changes in 2C-4b

- **Migration `0026_wave2_station2c4b_evidence_read.sql`** (applied to the live project; recorded in `schema_migrations` as `20261230200000`). New `wf_list_sample_evidence(p_sample_id)`: SECURITY DEFINER, `search_path = public`. It refuses an unauthenticated caller (`UNAUTHENTICATED`), `AI_SERVICE` and roles without `view` (`FORBIDDEN_ROLE`), an unknown sample (`SAMPLE_NOT_FOUND`), and an analyst outside the sample scope (`FORBIDDEN_SCOPE`). It returns document metadata only (no `storage_key`). Execute: `authenticated` only; `anon` has none. No table grant was added (owner decision; DEC-67). Live check: `anon` execute false; `authenticated` execute true; `authenticated` SELECT on `sample_evidence_links` false.
- **Scope rule (flagged for the owner):** the function uses the existing `analyst_can_see_sample` rule (migration 0020): test assignment OR custody involvement (from or to). The owner's wording says "assigned". The table policy already used this rule, and it was not changed here.
- `web/app/api/v1/samples/[id]/evidence/route.ts`: new `GET` that calls the function. The POST upload is unchanged.
- `web/app/[locale]/smp/detail/page.tsx`: the evidence list now comes from `wf_list_sample_evidence` on the server (it was a direct table read). A caller refused by the function sees "evidence is not available for your role", not "no evidence attached".
- `tests/db/station2c4b_tests.sql` (new suite, 5 checks, all rolled back, each with its own fixture): S2C4B-01 QA lists; S2C4B-02 assigned analyst lists; S2C4B-03 unassigned analyst refused with `FORBIDDEN_SCOPE`; S2C4B-04 anon has no execute, authenticated has; S2C4B-05 no direct SELECT on `sample_evidence_links` for authenticated. Added to `tools/run_db_suites.py`.
- `web/tests/e2e/oq/09-ui-wave1-closure.spec.ts` (AT-01 evidence): after the upload, the card is reloaded and the uploaded title must appear. The test's OQ_STATUS annotation was removed, so the item counts as PASS.
- `tools/run_db_suites.py`: the call to a suite's `run_*` routine is generic (station2c3 and station2c4b).
- `web/app/[locale]/smp/accession/page.tsx`: the list query includes `Accepted` (from 2C-4b earlier).
- `tools/gen_oq_specs.py`: fixme reasons for AT-03/04/05 now say `PENDING_WAVE` and name the UI specs that cover them. AT-08 (PG-LES-RUN), AT-16 and AT-17 (PG-TST-SPEC-VERSIONS) are `PENDING_WAVE` (Wave 3). Regenerated: only fixme reasons changed in 02, 03 and 05.
- The generic OQ-scenario skeletons for AT-03/04/05 are still `fixme` (they have no body). The real tests are in 08 and 09.
- `tests/db/oq_db_checks.sql`: AT-33 row `no_exposed_test_functions`.
- `tests/e2e/oq/helpers.ts`: `trainco` and `instoff` personas (2C-4).
- Evidence hygiene: `tests/evidence/oq-latest/e2e-results.json` was stale (an earlier run used `--reporter=line`, which skips the JSON reporter). It is regenerated by the configured reporters in the final run.

## 6. Findings and open items

- **F1, GAP-W1-EVIDENCE-LIST: CLOSED in 2C-4b (owner decision, file 9).** Before: `authenticated` had no SELECT grant on `sample_evidence_links`, so the card showed "no evidence attached" even after an upload. The owner rejected a direct grant (DEC-67). The fix is migration 0026 (section 5). Proof: DB suite S2C4B-01..05 (5/5), the gated spec 09 AT-01 test (the list on the card), and the live grant check. GAP-W1-UI-FORM-E2E moves from PARTIAL to **PASS for its defined scope** (accept/reject to Registered, custody handover and acknowledgement, evidence upload with the list, AT-03 refusals and acceptance).
- **F2, gated runs consume SIMULATED samples.** Each gated run moves samples to Rejected, Registered, or Under_Accession. The UI tests create their own fresh samples through the forms. The data in the Demo DB is SIMULATED.
- **F3, one blocked acceptance left a sample in Under_Accession.** `DEMO-S-0001` (SIMULATED) was screened to Under_Accession in an attempt that the blocker check refused. It stays there. This is correct server behaviour.
- **F4, local server.** A `next start` without the `NEXT_PUBLIC_*` values returns 500 on every server-side client. The gated suite needs the server started with those values (`/home/user/work/supabase_keys.env`). This is an environment note, not a product defect.
- **Open, not in 2C-4b scope:** AT-03 test-result entry and queue (Wave 3 page PG-LES-RUN); PG-TST-SPEC-VERSIONS (M06); the remaining AT-01 to AT-05 steps (PENDING_WAVE); the 28 `fixme` skeletons; DEC-36 and items 1-7 lab replies; third-party sign-offs (DEC-49).

## 7. Secret handling

No secret was written to the repo, the report, or the evidence files. `supabase_keys.env`, `demo_credentials.txt`, `test_accounts_credentials.txt` and the token file are excluded. The pre-push secret scan must show 0 blocking hits before the push (DEC-72).

## 8. Stop point

Pushed to `staging/wave-2` after the gates above (the SHA and Vercel state are recorded in `docs/SESSION_HANDOFF.md`). Do **not** merge to `origin/main` until the owner approves the wave report (DEC-18, DEC-27, DEC-49).

Proposed `main` merge message (not executed): "Wave 2 stations 2A-2C-4b (PENDING_WAVE): not closed, not QA sign-off (DEC-49)".
