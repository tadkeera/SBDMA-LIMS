# Session handoff (SBDMA-LIMS, Wave 2)

Updated with every push (DEC-72). A new session can resume from here.

- Branch: `staging/wave-2` (origin: https://github.com/tadkeera/SBDMA-LIMS)
- Protected: `origin/main` and `origin/production`. No commit, push or merge there without the owner's explicit approval (DEC-18, DEC-27, DEC-49).
- Last completed station: 2C-3 (M05 9, M07 8, M13 6 = 23 screens; migration 0025; report `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md`).
- Station in progress: 2C-4 (final closure of Wave 2: Playwright AT-03/04/05 and GAP-W1-UI-FORM-E2E, full DB suites, OQ report with `PENDING_WAVE`, docs update).
- Last pushed SHA: see the line `Pushed SHA` below (updated on each push).
- Pushed SHA: (pending first push)
- Next exact step: finish 2C-4 (Playwright UI tests under `RUN_MUTATING_OQ=1`, then DB suites, tsc, build, smoke, page-by-role, oq-api gated and ungated with `--out=`), then commit and push to `origin/staging/wave-2`, then stop before `main` and report.
- Gate before every push: secret scan (0 hits); `web/AGENTS.md`, `.env*`, `test_accounts_credentials.txt` and keys excluded; `npx tsc --noEmit` passes.
- Vercel: preview for the branch is checked after the first push; production is not changed.
- Open gaps: see `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md` (GAP-2C3-*), and the Wave 1 and Wave 2 gap lists in `docs/REQUIREMENTS_GAP_REGISTER.md`.
