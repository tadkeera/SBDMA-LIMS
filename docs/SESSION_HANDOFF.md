# Session handoff (SBDMA-LIMS, Wave 2)

Updated with every push (DEC-72). A new session can resume from here without the chat history.

- Branch: `staging/wave-2` (origin: https://github.com/tadkeera/SBDMA-LIMS)
- Protected: `origin/main` and `origin/production`. No commit, push or merge there without the owner's explicit approval after the wave-closing report (DEC-18, DEC-27, DEC-49).
- Pushed SHAs on `origin/staging/wave-2`:
  - `3f73367`: first backup push (2A, 2B, 2C-1, 2C-2, 2C-3; 119 files). Vercel preview `dpl_4J7SuAArHLfWtDpKYqPbXC6sSEZX` (project `sbdma-lims`) was building at the time.
  - `d15c476`: 2C-4 partial push (earlier commit in this branch). Vercel `dpl_4J7…` was READY on 3f73367; `dpl_6kyQ…` was READY on d15c476.
  - `5b99957`: 2C-4 closing set (UI form tests, DB harness cleanup, OQ report PENDING_WAVE). Vercel preview `dpl_C53J5BoJq4ZPAd4ftVV2mfsNxcCR`: **READY**, target preview (not production). Branch preview URL: https://sbdma-lims-git-staging-wave-2-tadkeeras-projects.vercel.app (deployment URL: https://sbdma-lims-mlvmjfr5e-tadkeeras-projects.vercel.app).
  - The latest SHA is the HEAD of `origin/staging/wave-2` (see `git log`). The docs commit that records this table is the HEAD after `5b99957`.
- Station 2C-4: **done for this scope; Wave 2 NOT closed.** Report: `tests/evidence/oq-latest/W2_STATION_2C4_REPORT.md`. Wave 2 status **PENDING_WAVE**.
  - Gates: tsc PASS, build PASS, smoke 33/33, page-by-role 0 real mismatches (348 checks; the 6 flagged rows are the expected PG-AUTH-LOGIN 307), load 0 mismatches (138), DB suites 0 FAIL (rls 25, integrity+wave1 64, wave2 31, station2c 16, 2C-2 4, 2C-3 4, oq_db 44), oq-api gated 61 PASS / 0 FAIL, ungated 50 PASS / 0 FAIL (separate output).
  - UI (gated, SIMULATED): W1 registration form PASS; AT-05 UI PASS (4 steps); AT-04 UI PASS (3 steps); AT-03 UI OPEN (no `Registered` sample; accession not yet run). Final full gated Playwright run: 27 passed, 29 skipped (fixme), 0 failed.
  - Harness cleanup: 9 test-only functions dropped from the live DB after their suites ran (list in the 2C-4 report). `test_results_validate` (trigger) and `wf_*` product functions kept.
  - OQ roll-up: `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md` (PASS 3, PARTIAL 23, PENDING_WAVE 6, DEFERRED 2). Baseline `2026-12-28` intact. `QA_SignOff` empty. No third-party sign-off (DEC-49).
  - Open: AT-03 UI (needs accession to `Registered`); GAP-W1-UI-FORM-E2E (only the registration form covered); AT-04/AT-05 PARTIAL due to fixme items in other specs; third-party sign-offs.
- Next exact step: owner review of the 2C-4 report and the Wave 2 closure decision. Stop before `origin/main` (no merge without explicit approval). Optional before closure: run the accession steps to `Registered` and rerun `08-ui-forms-wave1-wave2.spec.ts` for AT-03.
- Station 2C-4b (in progress, NOT pushed): closes GAP-W1-UI-FORM-E2E scope on `staging/wave-2`. Uncommitted work: accession list includes `Accepted`; spec 09 (5 tests: AT-02 accession, AT-32 reject, AT-30 custody, AT-01 evidence, AT-03 assign) with AT-ID titles; spec 08 (AT-01 registration, AT-05, AT-04); generator split fix (6 spec files, 34 ATs); `oq_report.py` `cls_skip`; DB check `no_exposed_test_functions` (AT-33; live PASS, 0 exposed); `run_db_suites.py` rewrite (DB suites 0 FAIL). Spec 09 passed 5/5 on the pre-rename titles (run24). Renamed-title rerun, the gate rerun, and the report update are NOT yet done. Evidence gap F1: `authenticated` has no SELECT on `sample_evidence_links` (GAP-W1-EVIDENCE-LIST), so the detail page never lists evidence; a grant change needs owner approval.
- Test harness note: `tests/db/*.sql` installs `run_*_tests` functions. Run each file before its suite, then drop it again (see the 2C-4 report, section 2).
- Gate before every push: secret scan (0 hits); `web/AGENTS.md`, `.env*`, `test_accounts_credentials.txt` and keys excluded; `npx tsc --noEmit` passes.
- Push method used in this sandbox: the GitHub token is read from the uploaded token file via `source /home/user/work/load_tokens.sh` and passed through an inline credential helper for that single command. Nothing is written to `.git/config` or to the repo.
- Vercel: production is not changed. The preview for the branch is checked after each push (state and SHA reported).
- Open gaps: `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md` (GAP-2C3-*), `docs/REQUIREMENTS_GAP_REGISTER.md`, and the Wave 1 and Wave 2 gap lists.
