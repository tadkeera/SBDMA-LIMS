# Wave 3 · Station 3B report (API layer)

Branch `staging/wave-3`. Parent before this station: `bf80d98`. Owner file 12. Status: **3B complete and closed (owner file 13). Count correction applied in 3C-1 (see `WAVE3_3C1_REPORT.md`).**

## 1. What was built
- **27 route files under `/api/v1/wf3/`: 25 POST and 2 GET** (verified against commit `d205428`: `git ls-tree` + handler count). The module split was not re-counted here, so no per-module figure is claimed. Each route calls one `wf_*` function with the caller's own session (DEC-67). The DB enforces roles and scope.
- **Reads:** `GET /api/v1/wf3/oos` (`wf_list_oos_cases`, ANALYST scope applies), `GET /api/v1/wf3/lots/{reagent|standard}` (`wf_list_lots`, balance from the ledger).
- **Shared plumbing:** `lib/domain/wave3.ts` (every Wave 3 refusal code from migrations 0027–0030, mapped to 403/404/409/422) and `lib/server/wf3.ts` (`wf3Call`). A refusal is never returned as 200. Unknown codes are 422.
- **Validation:** strict zod on every body (unknown fields → 422 before any RPC). UUID path ids are checked (422). Lot status is limited to `Released | On_Hold | Quarantine`. Movement direction is `IN | OUT | DISPOSE`. Quantity must be positive.
- **Not exposed by any route:** physical deletes (DEC-09). There is no DELETE method.
- **Unit input:** no route accepts a free-text unit. Units come only from `units_of_measure` (F8, `unit_id`).
- **approve_sign:** no route for it. Derived roles are refused in the DB (DEC-58). Confirmed by the gated run (ANALYST refused on approve).

## 2. oq-api extension (`web/tests/oq-api.mjs`)
- Ungated: anonymous 401 on 9 sampled write routes; strict-zod 422 on 4 routes; non-UUID 422; unknown lot kind 422; lot-status vocabulary 422; negative quantity 422; ANALYST OOS read 200 (scope); anonymous OOS read 401; PARTIAL rows for AT-07 and AT-03.
- Gated (`RUN_MUTATING_OQ=1`, SIMULATED, prefix `OQ-W3-20261230-2143`): 9 refusals, each must be non-2xx. ANALYST refused on spec approval, OOS advance, retest approval, lot status, protocol create, chamber status (all 403 FORBIDDEN_ROLE). Missing run (404). Missing lot and timepoint refused.
- Scope: AT-06, AT-07 (partial, Wave 3), AT-08 (complete within Wave 3), M08 server-side checks, M09 stability refusals.
- Positive chains (balance, retest run #2, timepoint pull) need seeded runs and lots. They are covered by the live DB suite `station3a` (13/13), not by the API file.

## 3. Results
| Gate | Result |
|---|---|
| `tsc --noEmit` | exit 0 |
| `next build` | exit 0; route table lists the `wf3` routes (25 POST files, 2 GET-only files) |
| smoke (`SMOKE_BASE` port 3100) | 33/33 PASS |
| oq-api ungated → `tests/evidence/oq-ungated/api-results.json` | PASS 69, SKIPPED 34, PARTIAL 2, FAIL 0 |
| oq-api gated → `tests/evidence/oq-w3-gated/api-results.json` | PASS 89, SKIPPED 20, PARTIAL 2, FAIL 0 |
| Live DB suites (`tools/run_db_suites.py`) | rls 25/25, integrity+wave1 64/64, wave2 31/31, 2C 16/16, 2C2 4/4, 2C3 4/4, 2C4b 5/5, 3A 13/13; oq_db_checks 36 PASS, 0 FAIL; AT-33 `no_exposed_test_functions` PASS |
| Secret scan (`git grep`) | 0 hits |

Gated evidence was written to `tests/evidence/oq-w3-gated/`, not `oq-latest`. Station 1C evidence, the 2026-12-28 baseline and the archived Wave 2 evidence were not touched. The gated run also re-ran the existing Wave 2 SIMULATED checks (they write new SIMULATED rows under their own prefix). Those rows are tagged with the W2 prefix.

## 4. Privilege check for the 3B report (owner file 12)
Read-only query on `information_schema.table_privileges` for `authenticated`:
- **25 remaining Wave 3 tables** (34 minus 6 kept SELECT exceptions and 3 revoked tables): **0 direct privileges**.
- Any non-SELECT privilege on any Wave 3 table: **0**.
- Revoked three (`documents`, `test_results`, `test_runs`): **0 grants**.
- Kept SELECT only (`GAP-3A-DIRECT-SELECT`): `oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`, `units_of_measure`. All SELECT only.

## 5. Open items carried into Wave 3
- **GAP-3A-DIRECT-SELECT (OPEN, must close inside Wave 3).** The five sensitive tables and `units_of_measure` still have direct SELECT for `authenticated`. Pages dash/oos, dash/exec, dash/kpi and w1/options read them directly. Plan: add `wf_*` read functions for those reads, move the pages in 3C-2/3C-3, then revoke SELECT in a cumulative migration before Wave 3 closes. **Not done in 3B.** The owner asked for this to be feasible in 3B, but moving those pages is 3C work. Doing it here would change Wave 1/2 pages outside 3B scope. Still mandatory before Wave 3 closes.
- AT-03/04/05 stay PARTIAL until Wave 3 screens exist (3C).
- AT-07 stays PARTIAL until Wave 4 (approval block and CoA, M11/M12).
- AT-16/17 close in Wave 6.
- DEC-57 and DEC-60 rules are "approved by owner, not confirmed by lab". F5 and GAP-11 lists are `PROVISIONAL`.
- The no-body routes (`wf_start_retest_run`, `wf_activate_stability_study`) need `{}` as the body. An empty body returns 400 BAD_JSON.

## 6. Next
Station 3C-1 (PG-TST-SPEC-VERSIONS and the M06 specification UI). Stopped here by owner instruction. The token file is kept at mode 600.
