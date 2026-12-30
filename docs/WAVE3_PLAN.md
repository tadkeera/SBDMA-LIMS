# Wave 3 plan (analysis only; no code, no migration yet)

Branch: `staging/wave-3`, created from `main` at `b39eb19` (pre-Wave-3 baseline, DEC-72).
Status: **PLAN FOR OWNER REVIEW. Stop point: implementation of 3A does not start until the owner approves this plan.**
Basis: DEC-64 (wave split), `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`, `docs/architecture/AT_COVERAGE_MAP.csv`, `docs/architecture/AT_COVERAGE_MAP_WAVE2_2C4.csv`, `docs/REQUIREMENTS_GAP_REGISTER.md`, `docs/validation/OQ_ACCEPTANCE_TEST_PLAN_AT01_34.md`, `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md`, migrations `0001`–`0026`.

## 1. Scope: 43 pages (DEC-64, W3)

Counted from the approved CSV: M06 15, M08 9, M09 9, M10 10 = **43**. The CSV has 173 rows, all `APPROVED_BY_OWNER`.

| Sub-station | Module | Pages | Count |
|---|---|---|---|
| 3C-1 | M06 specifications | PG-TST-SPECS, PG-TST-SPEC-VERSIONS, PG-SPEC-LIB, PG-SPEC-EFFECTIVE, PG-SPEC-LIMITS, PG-SPEC-COMPARE | 6 |
| 3C-2 | M06 quality (OOS, CAPA, deviations) | PG-QLT-QC, PG-QLT-OOS, PG-QLT-OOS-INV, PG-QLT-ROOT, PG-QLT-ACTIONS, PG-QLT-DEV, PG-QLT-CAPA, PG-QLT-CAPA-EFF, PG-QLT-QA-REVIEW | 9 |
| 3C-3 | M10 lab execution (ELN/LES) | PG-LES-MY-WORK, PG-LES-ASSIGNED, PG-LES-RUN, PG-LES-STEPS, PG-LES-ELN, PG-LES-RESULTS, PG-LES-RAW, PG-LES-QC, PG-LES-DEVIATION, PG-LES-HISTORY | 10 |
| 3C-4 | M08 reagents and standards | PG-RES-REAGENT-CAT, PG-RES-REAGENT-LOTS, PG-RES-STD-CAT, PG-RES-STD-LOTS, PG-RES-STOCK, PG-RES-RECEIPT, PG-RES-ISSUE, PG-RES-EXPIRY, PG-RES-SDS | 9 |
| 3C-5 | M09 stability | PG-STB-PROTOCOLS, PG-STB-STUDIES, PG-STB-BATCHES, PG-STB-CHAMBERS, PG-STB-TIMEPOINTS, PG-STB-SCHEDULE, PG-STB-RESULTS, PG-STB-TRENDS, PG-STB-REPORTS | 9 |

Suggested order: 3C-1, 3C-3, 3C-2, 3C-4, 3C-5. The first three carry the AT-06/07/08 chain.

## 2. Acceptance tests targeted in W3

| AT | Area | Pages named in the OQ plan | Status before W3 | What W3 must deliver | Dependencies outside W3 |
|---|---|---|---|---|---|
| AT-06 | Result and spec recording (M10/M06) | PG-SPEC-LIMITS, PG-LES-RESULTS | NOT_IN_DEMO | Numeric entry with raw and display value, HALF_UP rounding, unit match, LIST values, ND qualifier, negative checks | DEC-57 rules (ratified, not lab-confirmed); F5/F8 lists |
| AT-07 | OOS (M06) | PG-LES-RESULTS, PG-QLT-OOS, PG-QLT-OOS-INV, PG-REV-APPROVAL, PG-COA-BUILDER | NOT_IN_DEMO | OOS auto-opens case and sets sample `OOS_Hold`; investigation phases; close with QA decision; original result preserved | **PG-REV-APPROVAL (M11) and PG-COA-BUILDER (M12) are Wave 4.** The blocked-approval and blocked-certificate steps (step 3) cannot be fully tested in W3. |
| AT-08 | Retest (M10/M06) | PG-QLT-OOS-INV, PG-LES-RUN, PG-LES-HISTORY | NOT_IN_DEMO | Retest needs a written reason and supervisor/QA approval; new `test_run` #2; run #1 kept; full history | None outside W3 |
| AT-03 (remaining) | Test entry and queue | PG-LES-RUN, PG-TST-SPEC-VERSIONS | PARTIAL (2C-4) | Result entry, queue, and the two W3 pages | Closes only after 3C-1 and 3C-3 |
| AT-04 (remaining) | Instruments and calibration | PG-LES-RUN | PARTIAL (2C-4) | Run blocked on an out-of-service instrument | Closes after 3C-3 |
| AT-05 (remaining) | Training and competency | PG-LES-RUN | PARTIAL (2C-4) | Run blocked without competency | Closes after 3C-3 |

**Flag for owner:** AT-16 and AT-17 (M17/M06) are listed as PENDING_WAVE on the Wave 3 page PG-TST-SPEC-VERSIONS. Under DEC-64 they belong to W6 (AT-15..29). Two options: (a) W3 builds PG-TST-SPEC-VERSIONS and its server logic, and AT-16/17 close in W6 with the M17 pages; (b) the owner moves them into W3. This plan assumes (a).

## 3. Existing database objects (checked by name in migrations)

Already in the base schema (0001–0005), so they need no new tables unless 3A finds a column gap: `specifications`, `specification_versions`, `specification_limits`, `test_definitions`, `test_methods`, `method_versions`, `result_list_values`, `test_runs`, `test_results`, `calculation_versions`, `oos_cases`, `quality_events`, `investigation_actions`, `deviations`, `capa_actions`, `change_controls`, `reagents`, `reagent_lots`, `reference_standards`, `standard_lots`, `inventory_transactions`, `stability_studies`, `stability_timepoints`, `stability_protocols`, `stability_chambers`, `stability_conditions`, `eln_entries`, `eln_entry_steps`, `eln_templates`, `qc_runs`, `result_reviews`, `electronic_signatures`, `units_of_measure`, `documents`.

**Not verified yet:** column lists, RLS, and grants for these 34 tables. Step 3A-0 checks them from `information_schema` before any migration is written.

Existing `wf_*` functions that W3 can reuse: `wf_start_test_run`, `wf_set_sample_status`, `wf_assign_test`, `wf_list_spec_versions`, `wf_list_method_versions`, `wf_list_test_definitions`, `wf_attach_evidence`, `wf_register_evidence`, `wf_notify_qa`, `wf_require`, `wf_require_role`, `wf_audit`.

**Missing:** write functions for specification and version workflow, result entry and validation, OOS and investigation, retest, reagent and standard lots, stock, stability studies and results, and ELN. Each needs an `wf_*` function that is SECURITY DEFINER, role- and scope-checked, and returns the `403/409/422` codes used in Wave 2.

## 4. Gaps and conflicts that affect Wave 3

- **GAP-11 (open):** stock, stability, and change workflows are still to be specified. This blocks PG-RES-STOCK, PG-RES-EXPIRY, and the M09 pages. Need the workflow spec or an owner decision on a minimum rule set before 3C-4 and 3C-5.
- **C-05 (open, owner to confirm):** CAPA, deviations, change control, and internal audits sit under M06 as extended scope. PG-QLT-DEV and PG-QLT-CAPA depend on that boundary.
- **FR-025, BR-07, BR-12:** retest rules. AT-08 depends on them, and the register lists them as SPECIFIED, not executed.
- **DEC-44/DEC-47/DEC-60:** F5 value lists, F8 units, and F7 precision are ratified in part but not lab-confirmed. The UI can use the ratified values, and each list must be marked as provisional.

## 5. Open decisions and what they block

| Item | Status | Effect on Wave 3 |
|---|---|---|
| DEC-36 lab replies (items 1–7) | OPEN; lab request not sent (DEC-49) | Derived-role permissions stay provisional. PG-RES-REAGENT-CAT, PG-RES-STD-CAT, and the M08/M09 approval steps are marked "derived role, pending". |
| DEC-57 rounding and significant figures | Owner-ratified 2026-12-28, not lab-confirmed | **Buildable now.** AT-06 can use HALF_UP with the ratified rules, labelled as ratified. |
| F5 value lists | Pending lab; DEC-65 says custody codes are PROVISIONAL | Result LIST values and status values are seeded as provisional. The UI shows them as provisional, not final. |
| F7 precision | Owner-ratified (DEC-60), not lab-confirmed | Buildable now. |
| F8 unit list | Pending lab; DEC-47 says units are a reference | Units come from `units_of_measure`. Any unit missing from that table is not invented in the UI. |
| Gate E (Regulatory Validation) | Not passed (PHASE_10_REPORT); needs third-party inputs | Not a W3 build blocker. Must be confirmed before any W3 close claim. |
| DEC-49 third-party sign-offs | Not started | W3 closes as PENDING_WAVE and not QA-signed. |
| AT-14 and AT-34 | Wave 5 | Out of scope for W3. |
| Vercel production branch config | Open (DEC-70 note) | Production is skipped by the Ignored Build Step. Re-verify before any production step. |

**Buildable now with SIMULATED data:** the 43 pages, their server logic, and the RBAC checks, using the ratified rules. Values that wait on the lab (F5 lists, F8 units, derived-role approvals) are built as provisional and marked. The rules are not invented.

**Blocked or deferred:** PG-LES-*/PG-RES-* actions that need final lab value lists; the M11/M12 steps of AT-07; AT-16/17 (W6); any approve action for derived roles (DEC-58, no `approve_sign`).

## 6. Security and data rules that bind every 3A/3B/3C step

- DEC-67: `authenticated` gets no direct `SELECT/INSERT/UPDATE/DELETE` on Wave 3 tables. Reads go through role- and scope-checked functions. Writes go through `/api/v1/` and `wf_*` functions.
- AT-33: zero exposed test functions after each station (`no_exposed_test_functions`).
- ANALYST: sees only its own assignments, runs, and results (blinded where the page says so). It must not see M03/M04 data outside its scope.
- DEC-18, DEC-27, DEC-49: no push to `origin/main` or production without owner approval.
- DEC-71: PG-PRD-BATCH stays hidden from ANALYST; `wf_list_batches` refuses ANALYST.
- Demo credentials are shown in the reply only. Secrets are never committed.
- Audit: no physical delete (DEC-09); no edit to `audit_events` or `custody_events` (DEC-14).

## 7. Implementation plan

Each station follows the Wave 2 cycle: build, gate, commit, push to `origin/staging/wave-3`, update `docs/SESSION_HANDOFF.md`, check the Vercel preview for the branch (DEC-72). No push to `main` or production.

- **3A, database.** Step 3A-0: read the current columns, RLS, and grants of the 34 tables above from `information_schema`. Then write migrations `0027+` (additive only; DEC-67 rules). Add `wf_*` write functions and read RPCs for M06, M08, M09, M10. Add behavioural DB tests (`tests/db/station3a_tests.sql`) and register the suite in `tools/run_db_suites.py`. Gate: DB suites 0 FAIL; `no_exposed_test_functions` passes; zero direct grants.
- **3B, API and oq-api.** `/api/v1/` routes for each `wf_*` function, with `zod` validation and `403/409/422` mapping. Gated `oq-api` cases for AT-06/07/08 and the W3 part of AT-03/04/05. Ungated runs write to `tests/evidence/oq-ungated/` or `--out=` (DEC-71). Gate: smoke, tsc, and oq-api gated and ungated pass.
- **3C, UI, one sub-station at a time.** 3C-1 M06 specs, 3C-3 M10 lab execution, 3C-2 M06 quality, 3C-4 M08, 3C-5 M09. Each sub-station adds its pages under `web/app/[locale]/...`, the `nav.ts` role entries (role-aware), role checks, and Playwright tests. Then the OQ report and documentation (`docs/validation/OQ_RUN_WAVE3_*`, `docs/architecture/AT_COVERAGE_MAP_WAVE3.csv`). Gate per sub-station: tsc, build, smoke, secret scan 0 hits.

Wave 3 close is not QA sign-off. It remains PENDING_WAVE until the owner decides (DEC-49).

## 8. Decisions requested from the owner before 3A

1. Approve the 43-page scope and the 3A/3B/3C-1..5 split.
2. AT-16 and AT-17: keep them in W6 (assumed here), or move them to W3?
3. AT-07 steps that need M11/M12: accept a partial W3 close with the rest in W4, or hold AT-07 until W4?
4. GAP-11 (stock and stability workflows): provide the minimum rule set, or approve a plan to write it in 3A.
5. Confirm C-05: CAPA and deviations under M06 for W3.
6. Confirm that the ratified rules (DEC-57, DEC-60) may be used in the UI and tests while the lab is pending, marked as ratified and not lab-confirmed.
