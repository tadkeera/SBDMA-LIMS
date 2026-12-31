# Wave 3, Station 3C-4: M08 Reagents, Standards, Lots and Inventory

Status: **CLOSED under DEC-80 (owner decision, 2026-12-31). Station 3C-5 is separate (see `WAVE3_3C5_REPORT.md`).**
Owner directive: `عمل ممتاز في ال (1).txt` (parts a to e). Decisions: DEC-78 (3C-2 close), DEC-79 (this station).

## 1. Part (a): 3C-2 close items

| Item | Result | Evidence |
|---|---|---|
| Privilege proof, 34 tables | `authenticated` SELECT only on `units_of_measure`; 0 grants on the other 34 for authenticated, anon and PUBLIC | 3C-2 report |
| DEC-78 (analyst scope) | Recorded. `analyst_can_see_sample` kept as implemented (same rule as RLS). `GAP-3C1-ANALYST-SCOPE` stays OPEN pending the owner's "assigned" wording decision | `docs/PROJECT_DECISIONS.md` |
| Vercel READY for `042f539` | Confirmed earlier (`dpl_FpnxMAgj1RL1d4VotGk39inXjgU8`) | 3C-2 report |
| AT-33 result line | **PASS, now confirmed with a result row.** `no_exposed_test_functions` = PASS (0 exposed); `derived_roles_no_approve_sign` = PASS | `tests/evidence/w3-3c4/db_suites_3c4_c.json`, check code `no_exposed_test_functions` in `tests/db/oq_db_checks.sql` |
| 0035 rehearsal | Done: dry run exit 0, HTTP 201, rolled back | `tests/evidence/w3-3c2/rollback_0035_dry.log` |
| oq-api gated and ungated | Re-run after the line-540 PARTIAL-note edit, so the results now reflect the committed wording | `tests/evidence/w3-3c4/oq-api-ungated.json`, `oq-api-gated.json` |
| `GAP-3C3-DEVIATION-CAPTURE` | **NOT closed.** Still open | — |

## 2. Gates

| Gate | Result | Log |
|---|---|---|
| `tsc --noEmit` | exit 0 (final, after all edits) | `/home/user/work/tsc_3c4_final.log` |
| `next build` | exit 0 | `/home/user/work/next_build_3c4.log` |
| DB suites (`tools/run_db_suites.py`, live, after 0037) | exit 0. Every suite 0 FAIL. `station3c4` 14/14. `oq_db_checks` 36 PASS, 0 FAIL. `harness_drop` routines=18 | `tests/evidence/w3-3c4/db_3c4_c.log`, `db_suites_3c4_c.json` |
| Browser suite (`playwright.3c4.config.ts`, one clean run) | **7 passed, 0 failed** (6 read smoke, 1 write cycle) | `tests/evidence/w3-3c4/run_full.log` |
| oq-api ungated | PASS 69, FAIL 0, PARTIAL 2, SKIPPED 34 | `tests/evidence/w3-3c4/oq-api-ungated.json` |
| oq-api gated (`RUN_MUTATING_OQ=1`) | PASS 89, FAIL 0, PARTIAL 2, SKIPPED 20 | `tests/evidence/w3-3c4/oq-api-gated.json` |
| Secret scan (changed and new files, evidence) | 0 hits | — |

Earlier runs kept for the record: `run1.log` (read smoke 6/6; the write test failed on a selector, before any write), `run2_write.log` (write cycle 1/1). `db_3c4_a.log` (run 1, failed at S3C4-08) is also kept. `db_3c4_b.log` is the 14/14 run before 0037.

Not gated: `oq-latest` and the `1C` and `2026-12-28` baselines were not touched. Outputs use `tests/evidence/w3-3c4/` only.

## 3. Migrations

| File | Status |
|---|---|
| `supabase/migrations/0036_wave3_3c4_reagents.sql` | Applied live (HTTP 201). Dry run first (`rollback_0036_dry.log`). Zero direct grants to `authenticated`. Migrations 0001–0035 not modified |
| `supabase/migrations/0037_wave3_3c4_coa_register.sql` | **Added beyond the owner file, which names 0036 as the only new migration. Owner review requested (DEC-79 item 1).** Adds `wf_record_coa` and `wf_list_coa`. Reason: a standard lot cannot be received or released without a CoA (DB rule), and there was no way to register one. Additive, no grants to `authenticated`. Dry run (`rollback_0037_dry.log`, exit 0, rolled back), then live apply (`apply_0037.log`, exit 0, HTTP 201) |

## 4. What was built

Nine PG-RES-* pages (CSV `MATCHED`, `APPROVED_BY_OWNER`):

| Page ID | Route | Role gate (= DB read RPC roles) |
|---|---|---|
| PG-RES-REAGENT-CAT | `/res/reagent-cat` | INVENTORY, QA, DEPT_MANAGER, ANALYST, TECH_REVIEWER, LAB_DIRECTOR, AUDITOR |
| PG-RES-REAGENT-LOTS | `/res/reagent-lots` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-STD-CAT | `/res/std-cat` | as REAGENT-CAT |
| PG-RES-STD-LOTS | `/res/std-lots` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-STOCK | `/res/stock` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-RECEIPT | `/res/receipt` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-ISSUE | `/res/issue` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-EXPIRY | `/res/expiry` | INVENTORY, QA, DEPT_MANAGER, AUDITOR |
| PG-RES-SDS | `/res/sds` | all nine lab roles (as the RPC allows) |

Registry entries are in `web/lib/w1/pages.ts` (module `M08` added to the union) and nav entries in `web/lib/nav.ts`. Shared types and wording are in `web/lib/w1/res.ts`.

Route handlers under `web/app/api/v1/wf3/`: reagents (GET, POST), `reagents/[id]` (PATCH), `reagents/[id]/active` (POST), reference-standards (GET, POST), `reference-standards/[id]` (PATCH), `reference-standards/[id]/active` (POST), receipts (POST), inventory-ledger (GET), sds (GET, POST), and coa (GET, POST, new with 0037). The lot routes (`lots/[kind]`, `lots/[kind]/[id]/movements`, `lots/[kind]/[id]/status`, `reagent-lots`, `standard-lots`) already existed and are reused.

Error codes added to `WAVE3_STATUS` (`web/lib/domain/wave3.ts`). Refusals return HTTP 409 (state or balance), 422 (validation) or 404.

Browser persona: `inventory` added to `web/tests/e2e/oq/helpers.ts`, mapped to `inventory-officer.test@sbdma-lims.invalid`. Passwords are read at runtime only. The credentials file stayed mode 600 and was not printed.

## 5. Write cycle (tagged `SIMULATED-3C4`, DEC-09)

Test: `web/tests/e2e/3c4/res-reagents.spec.ts`. Evidence: `tests/evidence/w3-3c4/write_cycle_20261231003849.json` (full run). Nothing is deleted.

| Step | Actor | Result |
|---|---|---|
| Add catalogue reagent through the form (UI) | INVENTORY | Saved. Code `SIMULATED-3C4-R-20261231003849` |
| Receive lot, quantity 10 (`POST /receipts`) | INVENTORY | 201. Lot in Quarantine, balance 10 |
| Issue 2 while Quarantine | INVENTORY | 409 `LOT_NOT_ISSUABLE` (refused) |
| Release lot | QA | 200 |
| Issue 3 | INVENTORY | 200, balance 7 |
| Issue 99 (over balance) | INVENTORY | 409 `INSUFFICIENT_BALANCE` (no negative stock) |
| Receive with a past expiry | INVENTORY | 422 `EXPIRY_NOT_FUTURE` (no lot created) |
| Ledger shows the lot | — | 2 rows for the lot (IN and OUT) |

Recorded IDs: reagent `9de5f26f-6e7f-4c01-a6cf-24834df21e38`, lot `98f3b61b-a9e8-4c8e-aff3-661447eb5ebb` (from the earlier run, `write_cycle_20261231003819.json`). Each full run creates new IDs, and they are in the JSON for that run.

## 6. Not verified, and limits (kept separate from the gates above)

1. **Route HTTP behaviour is only partly exercised.** Over HTTP in the browser session: reagent POST (through the UI), receipts POST, movements POST, lot status POST, ledger GET, and the read GETs. Not exercised: reagent PATCH, reagent and standard `active` toggles, reference-standard POST and PATCH, `coa` POST and GET, `sds` POST, and standard-lot receipt. For the read GETs the test asserts status below 500 only; the response bodies were not checked.
2. **Standard-lot path not run end to end.** The CoA-required rule (COA_REQUIRED) is covered in the DB suite only, not in the browser.
3. **Stock rules are PROVISIONAL** (GAP-11). The lab has not confirmed the F5 lists, so the status and unit values follow `units_of_measure` only.
4. **Derived role.** INVENTORY_OFFICER is a derived role pending lab confirmation (DEC-36). It has no `approve_sign` (DEC-58).
5. **Role gap vs. the CSV.** The approved CSV gives LAB_DIRECTOR, ANALYST and TECH_REVIEWER view access to the stock, lot and expiry pages. The lot-list RPCs do not include those roles, so the pages follow the database and those roles see no lot data there. Logged as a gap (DEC-79 item 2). Not closed: changing it needs a new migration and an owner decision.
6. **ANALYST per-run consumption is not built.** The CSV allows it. The movement RPC accepts INVENTORY_OFFICER and QA_OFFICER only (DEC-79 item 3).
7. **SDS file storage is not built.** The register holds metadata and SHA-256 only (DEC-79 item 4).
8. **Diagnostic rows from earlier live probes were not cleaned up** (DEC-09): reagents with codes `DIAG-<hash>`, `DIAG2-<hash>` and `SIMULATED-3C4-DIAG3-R1`, plus two receipts on the DIAG and DIAG3 reagents. Suite runs also created `SIMULATED-3C4-*` rows. All are kept and are tagged.
9. **Earlier DB-suite run 1 failure.** NOT_FOUND:lot at S3C4-08 was not fully root-caused. Two causes were found and fixed (direct reads of `reagent_lots` and `documents` by `authenticated` raised 42501). Run 2 passed 14/14 and run 3 (after 0037) passed 14/14 again. Treat the root cause as partly understood.
10. **Stale server found.** A `next-server` process from an earlier session was still on port 3000, serving an older build. It was stopped and the server restarted from this build before any browser test ran.
11. **Credentials exposure (open).** Earlier, a full read of the test-accounts file printed all test-account passwords into tool output. The file was not read in full again. **Treat those passwords as a rotation candidate for owner review.**

## 7. Gaps and decisions

| Item | Status |
|---|---|
| `GAP-3C1-ANALYST-SCOPE` | OPEN (owner decision on "assigned" wording; DEC-78) |
| `GAP-3C3-DEVIATION-CAPTURE` | OPEN. Not closed in 3C-4 |
| `GAP-3C3-QC-WRITE` | OPEN (unchanged) |
| QA review decision | Deferred (unchanged) |
| Role gap, stock/lot/expiry pages vs. CSV | OPEN (DEC-79 item 2) |
| ANALYST consumption per run | Deferred (DEC-79 item 3) |
| SDS file storage | Deferred (DEC-79 item 4) |
| 0037 migration beyond the owner file | **Owner review requested (DEC-79 item 1)** |

## 8. Git

Branch: `staging/wave-3`. `origin/main` stays at `b39eb19` (not touched). Commit and push are done only if the gates above pass. Vercel status is reported after the push.

## 9. Next

Stop here. Station 3C-5 starts only after the owner reviews this report and decides on 0037 and the open gaps.

## 10. Close under DEC-80 (owner decision)

Owner file `عمل ممتاز ومنضب (17).txt`. The owner decided each DEC-79 item:

| DEC-79 item | Owner decision | Status now |
|---|---|---|
| (1) Migration 0037 beyond the owner file | **Approved retroactively** (DEC-80 item 1). | Closed. |
| (2) Role gap, stock/lot/expiry pages vs. CSV | Logged as **GAP-3C4-LOT-READ-ROLES**, **fail-closed** until lab confirmation (DEC-36). Read roles not widened (DEC-80 item 3). | Open (fail-closed). |
| (3) ANALYST per-run consumption not built | Deferred. Not built in 3C-5. | Open (deferred). |
| (4) SDS file storage not built | Deferred. Register holds metadata and SHA-256 only. | Open (deferred). |

Also decided by the owner (DEC-80):

- GAP-3C1-ANALYST-SCOPE stays **OPEN and fail-closed** (DEC-80 item 2).
- Test-account passwords are **not rotated now**. All test accounts and tokens are rotated together before any production environment (DEC-80 item 4).
- Future unplanned migrations must be flagged in the station report (DEC-80 item 5). 0039 (3C-5) is flagged on that basis.

### Confirmations for the 3C-4 close

| Confirmation | Result | Evidence |
|---|---|---|
| Privilege proof on the wave-3 table set plus 0036–0038 | 29 wave-3 tables with zero direct grants for `authenticated`/`anon` (3C-5 proof). The 29-table set comes from migrations 0027–0038, so it includes 0036 and 0037 tables (zero grants to `authenticated`, `anon`, PUBLIC). 0038 functions are EXECUTE-only for `authenticated`. The owner's "34-table list" is not defined in the repo and is not claimed. | `tests/evidence/w3-3c5/privilege_proof.md` |
| Smoke result | **33/33 PASS** on the final build (rerun in 3C-5). | `tests/evidence/w3-3c5/smoke_final.log` |
| Secret scan | **0 hits** for real secrets (repo, evidence, docs, code). The public Supabase project URL appears in three tool scripts; it is not a credential. | `WAVE3_3C5_REPORT.md` §8 |
| `web/lib/w1/options.ts` does not read `calculation_versions` directly | Confirmed: `grep -c calculation_versions web/lib/w1/options.ts` returns 0. | This section |

Vercel: `b24768a` is **READY** (`dpl_Exnhru3pziKRzgEtnp2UwY7og5i6`), confirmed in 3C-5.

Open after 3C-4 close: GAP-3C4-LOT-READ-ROLES (fail-closed), GAP-3C1-ANALYST-SCOPE (fail-closed), 3C-4 deferrals (ANALYST consumption, SDS storage). Gaps are listed in `REQUIREMENTS_GAP_REGISTER.md`.
