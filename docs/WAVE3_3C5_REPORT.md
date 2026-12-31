# Wave 3, Station 3C-5: M09 Stability (PG-STB, nine pages)

Status: **built and gated. Station 3C-5 close report. Stop here, before the wave-3 unified close (per owner directive).**
Owner directive: `عمل ممتاز ومنضب (17).txt`. Decisions: DEC-80 (3C-4 close), DEC-81 (3C-5 build), DEC-82 (unplanned migration 0039).

## 1. Scope built

- Nine PG-STB pages: PROTOCOLS, STUDIES, BATCHES, CHAMBERS, TIMEPOINTS, SCHEDULE, RESULTS, TRENDS, REPORTS. Registry (`web/lib/w1/pages.ts`) and nav (`web/lib/nav.ts`) updated. Loading, empty, error and blocked states on each page. ar/RTL and en/LTR checked.
- Derived outputs: TRENDS is a provisional table (not a chart). REPORTS is a provisional summary. Both are labelled PROVISIONAL (GAP-11). No shelf-life estimate, no approval block, no export. Those are Wave 4 (M11/M12).
- Sequence exercised end to end: protocol → study → chambers/conditions → timepoints → pull.
- Read GET routes under `web/app/api/v1/wf3/stability/` (protocols, studies, timepoints, schedule, results, trends, report, pull-candidates, chambers, conditions, batches, sites). Browser makes zero `/rest/v1/` requests (checked in Playwright).
- Write RPCs are the 0030 functions (unchanged).

## 2. Migrations

| File | Status | Flag |
|---|---|---|
| `supabase/migrations/0038_wave3_3c5_stability_reads.sql` | Applied live. 11 read RPCs, `authenticated` EXECUTE only, zero direct grants. Dry run and live apply logged (`rollback_0038_dry.log`, `apply_0038.log`). | **Planned under the owner directive** (3C-5 read RPCs). |
| `supabase/migrations/0039_wave3_3c5_report_fix.sql` | Applied live. Create-or-replace of `wf_stability_report` only. | **UNPLANNED. Flagged for owner review (DEC-82).** |

0001–0037 are not modified. 0038 is not edited (the defect was fixed by 0039).

### 0039 (unplanned): what and why

`wf_stability_report` (0038) failed with SQLSTATE 42702 (`s.protocol_uuid` ambiguous) for every existing study. A PL/pgSQL variable and a query alias were both named `s`. The defect was not caught by the empty-state check, only by the 3C-5 write cycle (run 4). Fix: rename the variable. Behaviour is otherwise unchanged. Regression test S3C5-14 added. Gap logged: GAP-3C5-WF-REPORT-DEFECT (closed by 0039).

## 3. Privilege proof (GAP-3C5-PRIV-SET)

Evidence: `tests/evidence/w3-3c5/privilege_proof.md`, test S3C5-01/02.

- **29 wave-3 tables** with zero direct privilege for `authenticated` and `anon` (and PUBLIC).
- Baseline SELECT for `authenticated` on `samples`, `test_assignments`, `users` (RLS, predates wave 3). `units_of_measure` SELECT only (F8, DEC-75).
- **Not claimed:** the owner's "34-table list" is not defined in any repo document (3C-2 report §5), so no 34-table proof is claimed. The owner's "33 wave-3 + units" count does not reproduce from the repo (29 + units). **Owner confirmation requested (GAP-3C5-PRIV-SET).**

## 4. Gates

Run on the final build (`next build` exit 0, server `npm run start` on port 3000).

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | — |
| `next build` | exit 0, 9 `stb/*` routes | `next_build.log` |
| Smoke (`web/tests/smoke.mjs`) | **33/33 PASS** | `smoke_final.log` |
| DB suites (`tools/run_db_suites.py`) | exit 0. rls 25/25, integrity_and_wave1 64/64, wave2 31/31, station2c 16/16, station2c2 4/4, station2c3 4/4, station2c4b 5/5, station3a 13/13, station3c1 16/16, station3c3 11/11, station3c2 7/7, station3c4 14/14, **station3c5 14/14**, harness_drop 19 routines, oq_db_checks 36 PASS / 9 SKIPPED / 0 FAIL | `db_suites_3c5.json/.log` |
| AT-33 (no exposed test functions) | PASS, all three checks | `db_suites_3c5.json` |
| OQ API, ungated | PASS 69, SKIPPED 34, PARTIAL 2, FAIL 0 | `oq-api-ungated.json/.log` |
| OQ API, gated (`RUN_MUTATING_OQ=1`) | PASS 89, SKIPPED 20, PARTIAL 2, FAIL 0 | `oq-api-gated.json/.log` |
| Playwright (`playwright.3c5.config.ts`) | **15/15 PASS** (6 personas read smoke, GET routes, analyst fail-closed, ar/en, write cycle) | `playwright_final.log`, `e2e-results.json` |
| Secret scan | 0 hits for real secrets (keys, tokens) in repo, evidence, docs, and code (see §8) | §8 |

### Not PASS, and why

- **9 OQ DB checks are SKIPPED, not PASS:** AT-03, AT-08, AT-11, AT-12, AT-19, AT-21, AT-25, AT-30, AT-32. Reasons in the suite output: NOT_IN_DEMO, no DB check in the baseline, no AI screen in Demo, offline UI not built.
- **OQ API PARTIAL 2:** AT-07 (depends on Wave 4 M11/M12). AT-03 (M10 browser proof incomplete, see `docs/WAVE3_3C3_REPORT.md`).
- **AT-04, AT-05, AT-07 are not claimed as passed.**

## 5. Write cycle (`SIMULATED-3C5`, DEC-09: no physical delete)

Final run: `tests/evidence/w3-3c5/write_cycle_20261231013726.json` (PASS). An earlier PASS run (run 5) is in `write_cycle_20261231013310.json`.

IDs from the final run (`…20261231013726`):

| Item | ID / code |
|---|---|
| Chamber | `f9ca0b75-aad9-42be-a7b9-e4073a879d59`, `SIMULATED-3C5-CH-20261231013726` |
| Condition | `8551fe28-cb05-45d1-a253-c84a797071fd`, `SIMULATED-3C5-K-20261231013726` |
| Protocol | `0d8b3324-4b71-49c5-aaa6-4bb7973a7880`, `SIMULATED-3C5-P-20261231013726` (Draft → Approved by QA_OFFICER) |
| Study | `4c2acd03-87d7-41cc-83fa-b3ae2efb0a5b` (Planned → Active) |
| Timepoint | `0f3dfb48-91cb-442b-986c-1e91fb10b25a` (Scheduled → Pulled) |
| Sample | `23723bc7-32de-47e0-b7e8-7d4ff1a73278`, `DEMO-S-0001` |
| Batch | `DEMO-B-001`, product `DEMO-PRD-01` |

Sequence and UI status codes: protocol approve → study activate (`activate_ui_status` 200) → pull (`pull_ui_status` 200). Trends 200, report 200.

**Negative refusals (all recorded in the evidence file):**

| Case | Result |
|---|---|
| Activate study with no timepoint | 409 `NO_TIMEPOINTS` |
| Re-pull a timepoint already pulled | 409 `TIMEPOINT_NOT_SCHEDULED` |
| ANALYST activates a study | 403 `FORBIDDEN_ROLE` |
| DEPT_MANAGER approves a protocol | 403 `FORBIDDEN_ROLE` |

Run 5 (`…013310`) has the same refusals (409 NO_TIMEPOINTS, 403 for ANALYST and DEPT_MANAGER approve). Activation sends `{}` by default (as the directive requires).

## 6. Role scope and deviations (DEC-81)

- ANALYST is fail-closed on protocols, studies, timepoints, schedule, trends and reports. The CSV allows view; the 0038 reads and 0030 writes do not. **GAP-3C5-STAB-ANALYST-SCOPE (High, open, fail-closed). Owner review requested (DEC-81 item 3).** Same rule as GAP-3C1-ANALYST-SCOPE, which stays open.
- Reception cannot list studies (the list RPC excludes RECEPTION). Study-by-id pages still work. The picker is hidden on pages where the list is not readable, with a message for roles that cannot list studies.
- Protocol approval is QA_OFFICER only (0030). The CSV also names AUTH_APPROVER. **GAP-3C5-PROTOCOL-AUTH-APPROVER (open, needs a DB decision).**
- No RPC for batch deposit in 0030. The batches page is read-only. **GAP-3C5-BATCH-DEPOSIT (High, open).**
- No due date on timepoints. **GAP-3C5-SCHEDULE-DUE-DATE (open, GAP-11).**
- Derived roles are pending lab (DEC-36). No `approve_sign` (DEC-58). No physical delete (DEC-09).
- Page gating is UI-only. DB enforcement is authoritative.

## 7. Defects found and fixed in this station

| Defect | Fix | Status |
|---|---|---|
| Protocol `study_type` enum mismatch with DB CHECK (23514 surfaced as 500) | Route zod enum, protocols page select, `lib/w1/stb.ts` `STUDY_TYPES` | Fixed |
| Spec activated study before timepoint | Spec reordered (refusal, timepoint, activate, pull) | Test fixed |
| Wrong expected status (422 instead of 409 for NO_TIMEPOINTS) | Assertion corrected to 409 | Test fixed |
| Reception blocked from the study list, so pull could not be reached | Picker hidden when list unreadable | Fixed |
| Race between activation and pull | Wait on POST responses, not `networkidle` | Test fixed |
| `wf_stability_report` 42702 for every study | Migration 0039 (unplanned, DEC-82) | Fixed, live |
| Test `S3C5-10` failed on `site_id` NOT NULL | Site selector in UI and site lookup in test (no weakening) | Fixed |

**Open shared gap (not fixed here):** GAP-SHARED-FROMDBERROR-23514. The shared `fromDbError` helper maps Postgres 23514 (CHECK violation) to HTTP 500, not 422. The protocol bug surfaced this way. The route is fixed. The shared helper is out of scope and is logged.

## 8. Secret scan

- Real secret values (anon key, service-role key, access tokens) from `web/.env.local` and the token file: **0 hits** in tracked and new files, evidence, tests, docs, and code.
- Token patterns (`sbp_`, `ghp_`, `github_pat_`) in tracked files: **0 hits**.
- Three committed tool scripts (`tools/seed_demo_auth.py`, `tools/seed_dept_manager_scoped.py`, `tools/seed_test_accounts.py`) contain the **public** Supabase project URL. That URL is not a credential. No key was matched in those files.
- Token file and test-account credentials file are mode 600. Test-account passwords were not printed or rotated (DEC-80 item 4).

## 9. Git and deployment

- Pushed to `origin/staging/wave-3`: `f444bb0` (part 1: 0038, station3c5 tests, runner, privilege proof, DEC-80/81, gap rows). This station's web changes, 0039, S3C5-14, evidence and this report are committed as `3cb8f25`.
- **Vercel:** `sbdma-lims` (`prj_KR8b5HhohDtbtBXmakjKGGJ0HEb9`).
  - `b24768a` (3C-4): `dpl_Exnhru3pziKRzgEtnp2UwY7og5i6` is **READY** (confirmed this session; it was BUILDING at the last check).
  - `f444bb0` (3C-5 part 1): preview `dpl_EYQcxhfTeGuwwDqYFSGh73xRKQWg` is **READY**.
  - New SHA `3cb8f25cdb80f666641eb6b4002090f175796f69` (this station, pushed to `staging/wave-3`): deployment `dpl_AcPj2Gp9Kd1DGLfHwtoeDJghpJoe` is **READY** (confirmed after push).
- **`origin/main` is not at `b39eb19`.** Remote `main` is at **`1726bc69f15e29ce94e4776d088b405c426aefe9`** ("Merge pull request #1 from tadkeera/staging/wave-3"). That merge contains the 3C-4 commit (`b24768a`). Nothing in this session pushed to `main`. The directive says to keep `main` at `b39eb19`. **This needs an owner decision: who merged `staging/wave-3` into `main` and whether to revert.** I have not force-pushed or reverted `main`. Vercel's production deployment of `main` is CANCELED (`dpl_Bh3UykG7WDSRCfqEZM4g9cA3MpoG`).

## 10. Not verified and limits

- Trends and report are provisional (GAP-11). Their numbers are not a stability claim.
- Wave 4 items (M11/M12 approval, export) are not built.
- The 9 SKIPPED DB checks and the 2 PARTIAL OQ rows are not claimed as PASS.
- 0038 and 0039 are both live in the demo database. Each run of the write cycle creates `SIMULATED-3C5` rows. Counts at close: 6 studies, 6 protocols, 11 chambers, 7 conditions with the `SIMULATED-3C5` tag (earlier failed runs included, by design, DEC-09).
- Owner items open: GAP-3C5-PRIV-SET, DEC-81 items 2 and 3 (ANALYST scope and the "assigned" wording), DEC-82 (0039), and the `main` discrepancy in §9.

## 11. Next

Stop. Wave-3 unified close is not started (owner directive). Owner to decide: `main` discrepancy, DEC-82, DEC-81 items 2–3, and GAP-3C5-PRIV-SET.
