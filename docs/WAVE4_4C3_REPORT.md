# Wave 4 · Station 4C-3 close report (M14 reports, 10 screens)

Status: **BUILT AND TESTED, PENDING OWNER REVIEW.** Stopped before the wave 4 unified close. QA_SignOff: (empty, DEC-49).
Directive 23. Decision DEC-89. Tag `SIMULATED-4C3`. Evidence: `tests/evidence/w4-4c3/`.

## 1. Scope delivered
- Ten M14 screens at `/rpt/*`: `PG-RPT-INTAKE` (`/rpt/intake`), `PG-RPT-STATUS` (`/rpt/status`), `PG-RPT-TAT` (`/rpt/tat`), `PG-RPT-OOS` (`/rpt/oos`), `PG-RPT-QC` (`/rpt/qc`), `PG-RPT-PRODUCTIVITY` (`/rpt/productivity`), `PG-RPT-INSTR` (`/rpt/instr`), `PG-RPT-REAGENT` (`/rpt/reagent`), `PG-RPT-STABILITY` (`/rpt/stability`), `PG-RPT-COA` (`/rpt/coa`).
- Route names follow the registry (`/rpt/instr`, `/rpt/reagent`), not the directive slugs. The API slugs (`instrument-utilization`, `reagent-consumption`, `sample-intake`, `sample-status`) are unchanged.
- One shared view (`web/components/w4/ReportView.tsx`, definitions in `web/lib/w4/reports.ts`). Each route is a thin wrapper. `ar` (RTL) and `en` (LTR). Loading (`rpt/loading.tsx`), empty, error and Forbidden states.
- Every screen shows the PROVISIONAL tag (DEC-36), the STD-21 source block, and a CSV link (`?format=csv`). The CSV has the STD-21 header and the PROVISIONAL tag, and the file name ends in `-PROVISIONAL.csv`. PDF and XLSX are not built (DEC-85 §7, `GAP-W4-RPT-PDF-XLSX`).
- Registered in `pages.ts` (10 `PG-RPT-*`, `module: "M14"`), `nav.ts` (`rptIntake`…`rptCoa`), `ui.tsx` (M14 label and group), and `page-manifest.json` (10 entries, `IMPLEMENTED (Station 4C-3, UI click-tested, SIMULATED-4C3)`; targeted string edits only).
- **Smoke T-APP-06 fix (owner-approved).** The samples dashboard (`/dashboard/samples`) lists the newest 200 rows. SIMULATED fixture rows from 4A, 4C-1 and 4C-2 pushed `DEMO-S-0001` to position 201 of 201, so T-APP-06 failed (32/33). The owner chose to add an exact-match `?q=sample_no` filter to that page and point T-APP-06 at it. The query keeps the user's RLS client and the 200-row list. The check matches the result cell `<td dir="ltr">DEMO-S-0001</td>`, not the search box, which echoes `q`. No fixture rows were deleted (DEC-09).

## 2. Role gate (DEC-89)
- Gate: page guard in `pages.ts` and `wf_report_*` role lists in `0040` (read-only, not changed). Fail-closed. Database read rights are not widened. No migration `0044`.
- **Deviation from the approved CSV:** `PG-RPT-PRODUCTIVITY` lists DEPT_MANAGER in `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`. DEC-89 makes it Forbidden for DEPT_MANAGER, and `wf_report_productivity` in `0040` already excludes it. The registry follows DEC-89.
- DEPT_MANAGER sees the other nine as provisional aggregates marked PROVISIONAL. `GAP-W4-REPORT-DEPT-SCOPE` stays OPEN/DEFERRED (no department scope built).
- Excluded roles (SUPER_ADMIN, ANALYST, TRAINING_COORDINATOR, TECH_REVIEWER where not listed) get the standard Forbidden state, not `module_error`.
- Role check (before commit): the `pages.ts` role arrays for all ten `PG-RPT-*` entries match the `wf_report_*` `wf_require_role` arrays in `0040` exactly (script comparison, 0 extra, 0 missing). The Playwright spec lists match `0040` on reading. The approved CSV matches `0040` on all ten except the DEC-89 productivity row (§2).

## 3. Browser evidence (tag `SIMULATED-4C3`)
- **Report flow** (`web/tests/e2e/w4-4c3/report-flow.spec.ts`; `tests/evidence/w4-4c3/report_flow_4c3.json`; `playwright_4c3_flow.log`): LAB_DIRECTOR, 10 screens × ar/en = 20 checks, all PASS. Each: title, PROVISIONAL tag, STD-21 block, one CSV link, CSV download with STD-21 and PROVISIONAL, file name `*-PROVISIONAL.csv`, no module or server error, correct direction. 0 `/rest/v1/` requests.
- **Role matrix** (`web/tests/e2e/w4-4c3/role-matrix.spec.ts`; `tests/evidence/w4-4c3/role_matrix_4c3.json`; `playwright_4c3_matrix.log`): 10 personas × 10 screens × ar/en = **200 rows, 0 mismatches, 0 `/rest/v1/` requests**. Outcomes: 96 rendered, 104 Forbidden, 0 module or server errors. ANALYST and SUPER_ADMIN are Forbidden on all 10. DEPT_MANAGER is Forbidden on productivity only.
- Regression: 4C-2 role matrix (`playwright_4c2_regression_matrix.log`) re-run with 4C-3 registry and nav changes: PASS (1 test). That run used the build before the `?q=` search change (§1); the samples page is not part of the CoA screens, so this is noted rather than re-run. The 4C-2 tracked output files it rewrote were restored with `git checkout`.

## 4. Gates (DEC-72)
Every gate ran on the final build (after the `?q=` change), with port 3000 killed by pid and confirmed 0 listeners first.

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | `tsc_4c3_final.log` |
| `next build` | exit 0, 10 `/[locale]/rpt/*` routes | `next_build_4c3_final.log` |
| Smoke | **33/33** (T-APP-06 PASS on search, T-APP-17 PASS) | `smoke_4c3.log` |
| `oq-api` ungated | PASS 69 / SKIPPED 34 / PARTIAL 2 | `oq_api_ungated.json/.log` |
| `oq-api` gated | PASS 89 / SKIPPED 20 / PARTIAL 2 | `oq_api_gated.json/.log` |
| DB suites (`run_db_suites.py`) | exit 0, 0 failures; AT-33 PASS (3 checks), derived roles PASS (`AT-09`/`AT-33` `derived_roles_no_approve_sign`) | `db_suites_4c3.json/.log` |
| Playwright 4C-3 | flow 20/20; matrix 200/200 | see §3 |
| Secret scan (narrowed) | 0 blocking hits; 0 files with hits | `secret_scan_4c3.log` |
| Credential files | `test_accounts_credentials.txt`, `demo_credentials.txt`: mode 600 | checked by `stat` |

**Smoke history:** the first run on the 4C-3 build gave 32/33 (T-APP-06, cause in §1). That log was overwritten by the final run. The final run is 33/33.

## 5. Non-deleted `SIMULATED-4C3` IDs (DEC-09, nothing deleted)
- Fixture tag `SIMULATED-4C3` is used by the Playwright specs. No new CoA or report fixture rows were created by 4C-3. Report values come from the existing SIMULATED fixture data.

## 6. Acceptance status (no change to PASS claims)
- AT-07 and AT-09..12 stay **not PASS** until wave 4 closes.
- AT-10 stays **PARTIAL** until M15 (wave 5).
- AT-33 and derived roles: PASS in the DB suites.

## 7. Gaps
- `GAP-W4-REPORT-DEPT-SCOPE`: **OPEN / DEFERRED** (DEC-89). Department scope is not built. DEPT_MANAGER sees organisation-wide provisional aggregates.
- `GAP-W4-RPT-PDF-XLSX`: **OPEN**. PDF and XLSX deferred (DEC-85 §7). CSV only in 4C-3.
- `GAP-W4-REPORT-RPC`: API and UI built for CSV. PDF and XLSX still open under `GAP-W4-RPT-PDF-XLSX`.
- `GAP-3C5-REPORT-EXPORT`: CSV on the M14 screens. `PG-STB-REPORTS` has no export.
- Not done: `tokens` file mode check. It was not found under `/home/user` within three levels, so it could not be checked in this station.
- Unchanged: `GAP-W4-AUTH-FLAKE`, `GAP-W4-SHELL-H1`, `GAP-W4-REVIEW-EMPTY-STATE` (open, deferred), `GAP-W4-DELEGATION-MODEL` (open), the six pre-production blockers (do not block 4C).

## 8. Delivery
- Branch `staging/wave-4` only. `origin/main` stays `a571026`. No force-push. No merge to `main`.
- Vercel preview: see the handoff section, updated after the push.

## 9. Stop
Stopped with this close report, before the wave 4 unified close. Owner review is needed for DEC-89, the T-APP-06 search change, and the productivity role deviation.
