# Session handoff (SBDMA-LIMS, Wave 2)

Updated with every push (DEC-72). A new session can resume from here without the chat history.

- Branch: `staging/wave-2` (origin: https://github.com/tadkeera/SBDMA-LIMS)
- Protected: `origin/main` and `origin/production`. No commit, push or merge there without the owner's explicit approval after the wave-closing report (DEC-18, DEC-27, DEC-49).
- Pushed SHAs on `origin/staging/wave-2`:
  - `3f73367` — first backup push: 2A, 2B, 2C-1, 2C-2, 2C-3 (119 files). Vercel preview `dpl_4J7SuAArHLfWtDpKYqPbXC6sSEZX` (project `sbdma-lims`) was building at the time of the push.
  - The latest SHA is the HEAD of `origin/staging/wave-2` (see `git log`). This file is updated on every push.
- Last completed station: 2C-3 (23 screens; migration 0025; report `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md`). Owner-approved (file 6).
- Station 2C-4: **partial**. Report: `tests/evidence/oq-latest/W2_STATION_2C4_REPORT.md`. Wave 2 status **PENDING_WAVE** (not closed).
  - Done: DB suites (0 FAIL), gated `oq-api` 61 PASS / 0 FAIL, Playwright 24 passed / 0 failed, OQ roll-up `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md`.
  - Open: AT-03, AT-04, AT-05 are PARTIAL (browser layer is `test.fixme`). GAP-W1-UI-FORM-E2E open (Wave 1 specs call the API, not the React forms). AT_COVERAGE_MAP only partly reviewed.
- Next exact step: write the browser (Playwright) click-and-submit specs for AT-03/04/05 and GAP-W1-UI-FORM-E2E under `RUN_MUTATING_OQ=1`, then re-run the OQ roll-up with `tools/oq_report.py` (write to a new file; do not overwrite the 1C or 2026-12-28 baseline files), then commit and push to `origin/staging/wave-2`, then stop before `main` and report.
- Gate before every push: secret scan (0 hits); `web/AGENTS.md`, `.env*`, `test_accounts_credentials.txt` and keys excluded; `npx tsc --noEmit` passes.
- Push method used in this sandbox: the GitHub token is read from the uploaded token file via `source /home/user/work/load_tokens.sh` and passed through an inline credential helper for that single command. Nothing is written to `.git/config` or to the repo.
- Vercel: production is not changed. The preview for the branch is checked after each push (state and SHA reported).
- Open gaps: `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md` (GAP-2C3-*), `docs/REQUIREMENTS_GAP_REGISTER.md`, and the Wave 1 and Wave 2 gap lists.
