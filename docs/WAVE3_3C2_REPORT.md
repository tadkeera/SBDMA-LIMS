# Wave 3 · Station 3C-2 · M06 Quality (close report)

Status: **3C-2 built and gated, NOT closed for AT sign-off.** Stop point honoured: 3C-4 not started.
Evidence folder: `tests/evidence/w3-3c2/`. All demo records are tagged `SIMULATED-3C2` where text is written.

## 1. Scope delivered

Nine M06 pages under `web/app/[locale]/qlt/`, registered in `lib/w1/pages.ts` (module M06) and `lib/nav.ts` (role-aware):

| Page | Route | Mode |
|---|---|---|
| PG-QLT-OOS | `/qlt/oos` | read, OOS/OOT register |
| PG-QLT-OOS-INV | `/qlt/oos-inv` | read + ApiForm writes to existing POST routes |
| PG-QLT-ROOT | `/qlt/root` | root-cause form |
| PG-QLT-ACTIONS | `/qlt/actions` | investigation actions |
| PG-QLT-DEV | `/qlt/dev` | deviations |
| PG-QLT-CAPA | `/qlt/capa` | CAPA register (GET) |
| PG-QLT-CAPA-EFF | `/qlt/capa-eff` | CAPA effectiveness |
| PG-QLT-QA-REVIEW | `/qlt/qa-review` | **read-only**; QA review decision action deferred |
| PG-QLT-QC | `/qlt/qc` | **read-only**; `GAP-3C3-QC-WRITE` stays open (`qc_runs` has no vocabulary constraints, so no `wf_record_qc_run` was added) |

Shared types and vocabularies: `lib/w1/qlt.ts`.

Dashboards `dash/oos`, `dash/exec`, `dash/kpi` now read through `apiGet` with the `asQuery` adapter (`lib/w1/serverApi.ts`). They no longer query the revoked tables directly.

## 2. Database (migration 0035, applied live, HTTP 201)

`supabase/migrations/0035_wave3_3c2_read_rpcs_select_revoke.sql`

- Four read RPCs: `wf_list_capa_actions`, `wf_list_investigation_actions` (ANALYST refused), `wf_list_quality_events`, `wf_list_calculation_versions`. All EXECUTE for `authenticated` only.
- Closes `GAP-3A-DIRECT-SELECT`: `authenticated` SELECT revoked on `oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`. `units_of_measure` keeps SELECT (F8).
- Analyst scope mirrors the RLS policies: `quality_events` uses `analyst_can_see_sample`; `calculation_versions` is refused for ANALYST.
- Migrations 0001–0034 untouched.

Suite: `tests/db/station3c2_tests.sql` (7 checks), registered in `tools/run_db_suites.py`. Full DB run: **0 FAIL** (`/home/user/work/db_3c2_a.log`).

## 3. API routes

| Route | Method | Added |
|---|---|---|
| `/api/v1/wf3/capa` | GET | new |
| `/api/v1/wf3/oos/[id]/actions` | GET | new |
| `/api/v1/wf3/quality-events` | GET | new |
| `/api/v1/wf3/calculation-versions` | GET | new |

All use `prepareRead` with `wf3Call`.

Live probe (`tests/evidence/w3-3c2/routes_probe.log`, Playwright, demo accounts):

| Route | QA | ANALYST |
|---|---|---|
| `/api/v1/wf3/capa` | 200, 0 rows | 200, 0 rows |
| `/api/v1/wf3/quality-events` | 200, 12 rows | 200, 12 rows (limited to samples the analyst can see) |
| `/api/v1/wf3/calculation-versions` | 200, 0 rows | 403 FORBIDDEN (expected) |

The 0-row results are empty demo data. They are not verified reads of content.

## 4. Gates

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | PASS (exit 0) | `/home/user/work/tsc_3c2_c.log` |
| `next build` | PASS (exit 0), 9 `/qlt/` routes present | `tests/evidence/w3-3c2/next_build_3c2.log` |
| Smoke | **33/33 PASS** | `tests/evidence/w3-3c2/smoke_3c2.log` |
| DB suites (incl. station3c2, 7 checks) | 0 FAIL | `/home/user/work/db_3c2_a.log` |
| Browser read smoke, 9 pages × {qa, analyst} + GET routes | **20/20 PASS** | `tests/evidence/w3-3c2/run1.log` |
| Secret scan | 0 real hits (one `service_role` grant string in `tools/rebuild_db.sh`, not a key) | — |
| Vercel `f854557` (3C-3 batch 2, last pushed commit) | READY (`dpl_DT6rmvhunvddarHQ712uywjtD2Zx`) | Vercel API |

The browser smoke checks only that each page loads without an application error and makes **no `/rest/v1/` calls from the browser**. It does not check the page content.

## 5. What is NOT verified (do not read as passed)

- **Page content and write paths.** The database has 0 OOS cases, and no sample is in `Under_QA_Review`. So OOS investigation, root cause, actions, deviation, CAPA-effectiveness and QA-review writes have not been exercised with real data.
- **Role matrix.** Only QA and ANALYST were run in the browser. The full page-by-role check is still open.
- **AT-04 / AT-05 / AT-07.** Not promoted. No browser proof was taken for them in this station.
- **34-table privilege proof.** The "33 of 34 with 0 direct privileges; `units_of_measure` sole exception" claim is still open. The 34-table list is not defined in any doc. Only the 3B counts exist.
- **Analyst scope question (owner decision).** The spec says "assigned". The implemented rule (`analyst_can_see_sample`) is test assignment OR custody involvement. This matches the existing RLS and is unchanged, as in `docs/SESSION_HANDOFF.md`.

## 6. Open gaps carried

- `GAP-3C3-QC-WRITE`: QC run recording not built (no vocabulary constraints on `qc_runs`).
- QA review decision action: deferred.
- `GAP-3C1-ANALYST-SCOPE`: unchanged, still open (fail-closed).
- 34-table list definition: open (see §5).

## 7. Next step

Stop here. 3C-4 (M08) is not started.
