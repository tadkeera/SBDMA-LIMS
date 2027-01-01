# Wave 6 · Close report (station 6D-CLOSE)

**Status:** Wave 6 is closed on `staging/wave-6` and is **ready for owner review**. The `main` promotion has NOT started and waits for the owner (DEC-110).
**Decision record:** DEC-110 in `docs/PROJECT_DECISIONS.md`. Gap status: `docs/REQUIREMENTS_GAP_REGISTER.md` (section 7 is the consolidated table).
**Evidence folder:** `tests/evidence/w6-close/`. The protected `tests/evidence/oq-latest/` was not touched.
**Owner file:** "عمل ممتاز ومنضب (41)".

## 1. Scope of 6D-CLOSE

6D-CLOSE is the last step of Wave 6. It closes the one UI mismatch left from 6C-1 and records the close. It changes no migration and no database function.

| Item | Change | Decision |
|---|---|---|
| GAP-6C1-11 (`/ai/insights` visible to DEPT_MANAGER) | **Fail-closed.** DEPT_MANAGER is removed from the `PG-AI-INSIGHTS` roles in `web/lib/w1/pages.ts` and `web/lib/nav.ts`, and from the 6C-1 spec `web/tests/e2e/w6c1/w6c1.spec.ts`. The DB guard `wf6_ai_insights` already refused this role (`wf_require_role(array['LAB_DIRECTOR','QA_OFFICER','AUDITOR'])`, read-only check on the live definition). The screen's gap note in `web/app/[locale]/ai/insights/page.tsx` is updated. | DEC-110 |
| Gap register | GAP-6C1-11 → **DEFERRED** (DEC-110). New section 7 lists all 149 gap rows with a consolidated status and the raw register text. | DEC-110 |
| Counter baselines | S6A-47 (36 → 38) and S6A-54 (26 → 27), matching `wf6_ai_s…` in the 6A batch-1 tests. Approved by the owner. | DEC-110 |

A new department-scoped insights feature was **not** built. The 6C-1 standing gap is closed by removing the role, as DEC-110 directs.

## 2. Wave 6 summary (6A to 6D-FIX)

| Station | What it delivered | Decisions | Pushed to `staging/wave-6` |
|---|---|---|---|
| 6A-0 | Wave 6 plan approved; DEC-67 conflict resolved | DEC-101 | (earlier) |
| 6A batch 1 | M20 offline functions and M18 AI functions (`0053`, `0054`), SoD anon revoke (`0055`), tests S6A-31..47 | DEC-102, DEC-103 | `30dcd3e` |
| 6A batch 2 | M21 validation functions (`0056`), tests S6A-48..55, DB-scope close | DEC-104 | `f85677b` |
| 6B | `/api/v1/wf6/` API layer for M17–M21 (65 endpoints in 49 route files, 66 handlers after the DEC-106 correction), read functions `0057`, AUDITOR read-only guard `0058` | DEC-105, DEC-106 | `3fb3b16` |
| 6C-1 | 12 screens M17/M18/M19 on `/api/v1/wf6`. Report `docs/WAVE6_6C1_REPORT.md` | DEC-106, DEC-107 | `6fd55e6` |
| 6C-2 | 8 M20 offline screens. Report `docs/WAVE6_6C2_REPORT.md` | DEC-107 | `35bb0bc` |
| 6C-3 | 13 M21 validation screens, migration `0059` (SoD). Report `docs/WAVE6_6C3_REPORT.md` | DEC-108 | `5905065` |
| 6D-FIX | Gap repair for 6C-1, 6C-2, 6C-3. Migration `0060` (13 function changes, 4 new read functions). Report `docs/WAVE6_6D_FIX_REPORT.md` | DEC-109 | `a4bfb4b` |
| 6D-CLOSE | Fail-closed role removal (GAP-6C1-11), gap register section 7, this report, handoff update | DEC-110 | (this station) |

**Manifest:** **173 / 173 IMPLEMENTED**, 0 SPECIFIED (smoke `T-APP-13`).

**Migrations:** `0001–0060` are live and frozen. **No migration `0061`** (DEC-110).

## 3. Gates on the final tree

Run on the final tree (app code, tests, and docs as committed by 6D-CLOSE).

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit -p .` (`web/`) | exit 0 | `/home/user/work/close_tsc.log` |
| `next build` | exit 0 | `/home/user/work/close_build.log` |
| Smoke (`web/tests/smoke.mjs`) | **33 / 33** | `tests/evidence/w6-close/smoke.log` |
| Browser: `/ai/insights` role check (ar + en) | **8 / 8 PASS**. DEPT_MANAGER gets Forbidden and no insights API call. LAB_DIRECTOR, QA_OFFICER and AUDITOR keep access. 0 "could not load", 0 `/rest/v1/`, 0 HTTP 5xx | `tests/evidence/w6-close/insights_role_check.json` |
| OQ API ungated (`tests/oq-api.mjs`) | **PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0** | `tests/evidence/w6-close/oq-ungated/api-results.json` |
| `run_db_suites.py` | exit 0, **0 FAIL**. `oq_db_checks` 36 pass / 0 fail. `station6a_m21` 8/8 | `tests/evidence/w6-close/db_suites.json`, `db_suites.log` |
| Secret scan (`prepush_scan.py`) on the 6D-CLOSE commit | **0 hits**: 1293 files, 0 token-pattern hits, 0 secret-value hits, 0 forbidden names | `/home/user/work/prepush_scan_close.log` |

**Not re-run on 6D-CLOSE: OQ API gated (`RUN_MUTATING_OQ=1`).** This run writes SIMULATED rows to the live database. The owner asked that the six existing `SIMULATED-6DFIX-` rows be kept as they are, so no new ones were added in this station. The last gated result is the 6D-FIX run: PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0 (`tests/evidence/w6-6d-fix/oq-gated/`). It can be run later by the owner if they want a fresh gated result.

**Smoke check change (disclosed).** `T-APP-09` (DEC-68, analyst sees the assigned sample and not the unassigned one) failed on the first run, at 32/33. Cause: the analyst can see 213 samples, 200 of them newer than `SMP-2026-00510`. The unfiltered list shows only the newest 200 visible rows, and test data created since 6D-FIX pushes the assigned sample out of that window. RLS was not changed. `samples_read_view` and `analyst_can_see_sample` are the same as in migration `0020`. The check now looks up each sample by exact number (`?q=`, a filter the page already has), with the same positive and negative conditions. It passes 33 / 33.

## 4. Browser check (DEC-110)

The route check covers `/ar/ai/insights` and `/en/ai/insights` with four personas. The DEPT_MANAGER persona is a SIMULATED account, as in earlier stations.

| Role | ar | en | Expected |
|---|---|---|---|
| DEPT_MANAGER | Forbidden, 0 insights API calls | Forbidden, 0 insights API calls | Forbidden (fail-closed) |
| LAB_DIRECTOR | access | access | access |
| QA_OFFICER | access | access | access |
| AUDITOR | access | access | access |

## 5. Disclosures (owner's list)

- **6C-3 report unedited.** Reference commit `5905065` (6C-3: 13 M21 validation screens, migration `0059`). Its Vercel deployment is `dpl_6EPqwvZ4jDXxqtJMKzozUJdqGoMW`. `docs/WAVE6_6C3_REPORT.md` is not changed in this station. Its gaps are tracked in the register and section 7.
- **Secret scan exception.** `/home/user/work/prepush_scan.py` has a conditional exception for `web/.env.example`. It is allowed only when every value in that file is empty. Any non-empty value still fails the scan (exit 1).
- **DB guard for document self-approval.** The database refuses document self-approval (`SELF_APPROVAL_FORBIDDEN`, 42501, returned as 403). This is enforced in `0059` and `0060`, not in the UI.
- **SIMULATED rows.** The six `SIMULATED-6DFIX-` rows from the 6D-FIX gated run are kept and not deleted (DEC-09). No new SIMULATED rows were written in 6D-CLOSE (section 3).
- **Smoke check T-APP-09** was changed to an exact-number lookup (section 3). Its intent is unchanged.
- **Gap register counts.** Section 7 uses a mechanical rule to turn the free-text register status into one of five values. Raw text is kept in the last column of each row, so any row can be checked. Totals: **OPEN 76, CLOSED 32, DEFERRED 25, PARTLY CLOSED 14, NOT STATED 2** (149 rows).

## 6. What remains open (not closed by Wave 6)

- **AT-14 and AT-34: PARTIAL** until QA runs OQ/PQ (DEC-49).
- **Independent risk acceptance: PARTIAL** (DEC-49).
- **`QA_SignOff` stays empty** (DEC-49). Only QA fills it.
- **Gap items:** 76 OPEN and 14 PARTLY CLOSED rows in the register (section 7). Each is a known item and is not hidden.
- **AT-07 and AT-03 PARTIAL** (W3 scope, as in earlier stations).

## 7. Human QA prerequisites before `main`

1. QA runs OQ and PQ on the final `staging/wave-6` tree, including the gated OQ run (`RUN_MUTATING_OQ=1`), which was not re-run here.
2. QA reviews the 6C-3 and 6D-FIX SIMULATED rows and decides on their disposal (DEC-09 keeps them).
3. QA records AT-14 and AT-34 in the QA evidence (DEC-49). Owner signs `QA_SignOff`.
4. Owner approves the promotion of `staging/wave-6` to `main` (DEC-110 forbids it before that approval).
5. Owner reviews the OPEN and PARTLY CLOSED gaps in section 7 and decides which go to the next wave.

## 8. Constraints kept (DEC-110)

- No migration `0061`. `0001–0060` are frozen.
- No merge and no promotion to `origin/main`. `origin/main` stays at `51d5a5b`.
- `Ignored Build Step` is unchanged.
- `QA_SignOff` is empty (DEC-49).
- Only the `staging/wave-6` branch is pushed.
- The token file is kept at mode 600 and is not printed.
