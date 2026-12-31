# Wave 3 · Station 3C-1 report (M06 specification screens)

Branch `staging/wave-3`. Owner file 13 (`عمل ممتاز ومنضب (13).txt`). Status: **3C-1 complete. Stopped before 3C-3 (M10), per owner file 13 and DEC-74.**

## 1. Scope delivered (six pages, PG-TST-SPECS … PG-SPEC-COMPARE)

| Page ID | Route (after locale) | Roles (from approved CSV) | What it does |
|---|---|---|---|
| PG-TST-SPECS | `/tst/specs` | QA_OFFICER (manage); DEPT_MANAGER, TECH_REVIEWER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR (read); ANALYST (linked only, see §4) | List, search, create (QA), enable or disable with a reason (QA). Empty state with a create action for QA. |
| PG-TST-SPEC-VERSIONS | `/tst/spec-versions?spec=` | QA_OFFICER (create, link, approve); AUTH_APPROVER, DEPT_MANAGER, TECH_REVIEWER, LAB_DIRECTOR, AUDITOR (read) | Versions with draft or approved-locked status, create draft, link a regulatory reference, approve with a reason. Refusals show the code. |
| PG-SPEC-LIB | `/spec/lib` | read roles plus ANALYST | Read-only library. Shows the latest **approved** version label only. Unapproved drafts are never shown as reference. |
| PG-SPEC-EFFECTIVE | `/spec/effective` | QA_OFFICER, DEPT_MANAGER, TECH_REVIEWER, LAB_DIRECTOR, AUDITOR | Approved versions with status (current, scheduled, expired), overlap alert, expiry within 30 days. Dates are UTC. Read-only. |
| PG-SPEC-LIMITS | `/spec/limits?version=` | QA_OFFICER (add to draft only); DEPT_MANAGER, TECH_REVIEWER, AUTH_APPROVER, AUDITOR, ANALYST (read) | Limits with comparator, lower, upper, unit code (from `units_of_measure`), qualitative rule. Approved versions are shown as locked. |
| PG-SPEC-COMPARE | `/spec/compare?spec=&a=&b=` | QA_OFFICER, DEPT_MANAGER, TECH_REVIEWER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR | Read-only side-by-side diff (added, removed, changed, unchanged). Export is a CSV with a STD-21 header (source, generated UTC, requester, both versions). |

Cross-cutting, all six pages:
- **Arabic RTL default, English LTR** (`/ar/…`, `/en/…`). Verified in the browser (`html dir`).
- **Loading:** `loading.tsx` per route (role=status). **Empty:** per page, with the CSV wording. **Error:** `ErrorState` with the API code. **Forbidden:** the shared `Frame` / `Forbidden` (role=alert). The page guard uses the approved role list.
- **All reads and writes go through `/api/v1/`.** Browsers do not query the database directly. A browser test asserts zero `/rest/v1/` requests on the spec pages.
- **Writes** use the shared `ApiForm` (real form submission). The server validates with strict zod and the DB decides RBAC.
- **Nav:** `lib/nav.ts` gets `tstSpecs`, `specLib`, `specEffective` with role arrays. The other three pages are reached from their parent pages.
- **Registry:** six entries in `lib/w1/pages.ts` (module `M06`, added to the union type and to `MODULE_LABEL` in `ui.tsx`). `lib/page-manifest.json` status updated.

## 2. Database (migration `0032_wave3_3c1_spec_screens.sql`)

Applied after a dry run that ended with ROLLBACK (`run_migration.py dry` → HTTP 201) and then a live apply (HTTP 201, `remaining_select_on_revoked: 0`).

What it does:
- **R1, AT-16:** `wf_approve_spec_version` refuses with `REGULATORY_LINK_REQUIRED` unless the specification has an **Approved** link to a regulatory reference. A Pending link is not enough. The check runs after `NO_LIMITS`, so the existing order is kept.
- **R2, BR-03:** approval refuses `SPEC_RANGE_OVERLAP` when another approved version of the same spec overlaps in time.
- **R3:** `wf_set_spec_limit` is QA_OFFICER only. The 0027 version also let DEPT_MANAGER add limits, which the approved page does not allow.
- **R4, DEC-09:** `wf_set_specification_active` disables or enables a specification. It never deletes. A spec with an approved version cannot be disabled (`SPEC_IN_USE`). Adds `specifications.is_active`.
- **Reads:** `wf_list_specifications`, `wf_list_spec_versions`, `wf_list_spec_limits`, `wf_list_spec_regulatory_links`, `wf_list_regulatory_references`, each role-checked (`wf_spec_read_gate`) and executed as `SECURITY DEFINER`. The spec tables still have **no direct `authenticated` grant** (DEC-67).
- **Writes:** `wf_link_spec_regulatory` (QA_OFFICER; duplicates refused with `DUPLICATE_LINK`; status limited to Pending or Approved).
- **Grants:** execute to `authenticated` only. No `anon`, no `public`.

Routes added under `/api/v1/wf3/`: `specifications` (GET, POST), `specifications/[id]/versions` (GET, POST), `specifications/[id]/regulatory-links` (GET, POST), `specifications/[id]/active` (POST), `regulatory-references` (GET), `spec-versions/[id]/limits` (GET added; POST existed). Plus `GET /api/v1/units` (reads `units_of_measure` through the caller's session, F8, DEC-75). `lib/domain/wave3.ts` maps the new codes (`REGULATORY_LINK_REQUIRED` 422, `SPEC_RANGE_OVERLAP` 409, `SPEC_IN_USE` 409, `DUPLICATE_LINK` 409, `APPROVAL_STATUS_INVALID` 422).

### S3A-12 (correction to the session memory)
The memory said S3A-12 would need a fixture change. It does not. S3A-12 approves a version with no limits and expects `NO_LIMITS`. `NO_LIMITS` is still checked before the link rule, so the assertion holds. `tests/db/station3a_tests.sql` is unchanged.

### New DB suite `tests/db/station3c1_tests.sql` (16 checks, registered in `tools/run_db_suites.py`)
Covers AT-16 (no link, Pending link, Approved link succeeds), double approval (`ALREADY_APPROVED`), BR-03 overlap, link status and duplicate link, BR-15 ANALYST empty list, TRAINING_COORDINATOR refused, DEC-09 (SPEC_IN_USE; disable not delete; no physical delete), F8 unit code on limit rows, DEC-67 (no direct SELECT), AT-17 (SPEC_VERSION_LOCKED), DEPT_MANAGER refused on limit writes, and the QA create-and-list read.

## 3. Evidence

| Gate | Result | Source |
|---|---|---|
| 3C-1 DB suite (`station3c1`) | **16 / 16 PASS** | `/home/user/work/db_suites_3c1.json` |
| Full DB suites after 0032 | rls 25/25; integrity_and_wave1 64/64; wave2 31/31; station2c 16/16; station2c2 4/4; station2c3 4/4; station2c4b 5/5; station3a 13/13; oq_db_checks **36 PASS, 9 SKIPPED, 0 FAIL** | `/home/user/work/db_suites_3c1.log` |
| Migration 0032 | dry run HTTP 201 (ROLLBACK); live HTTP 201 | `run_migration.py` |
| `tsc --noEmit` | exit 0 | — |
| `next build` | exit 0. All six pages and the new routes are in the route table | `/home/user/work/next_build_3c1.log` |
| Smoke (`tests/smoke.mjs`) | **33 / 33 PASS, 0 FAIL** | `/home/user/work/smoke_3c1.log` |
| `oq-api` ungated | **69 PASS, 0 FAIL**, 2 PARTIAL | `/home/user/work/oq_api_3c1_ungated.log` |
| `oq-api` gated (`RUN_MUTATING_OQ=1`, prefix `OQ-W3-3C1`) | **89 PASS, 0 FAIL**, 20 SKIPPED, 2 PARTIAL | `/home/user/work/oq_api_3c1_gated.log` |
| Playwright, read-only (no writes) | **6 / 6 PASS** (AR RTL, EN LTR, ANALYST empty, TRAINCO forbidden, DEPT read-only, no direct DB calls) | `tests/evidence/w3-3c1/` logs |
| Playwright, with writes (`RUN_MUTATING_OQ=1`) | **11 / 11 PASS** (real clicks and real form submissions) | `/home/user/work/3c1_ui_full.log` |

Playwright config: `web/playwright.3c1.config.ts`, output `tests/evidence/w3-3c1/`. It does **not** reuse the Station 1C config or folder (`tests/evidence/oq-latest`).

### Browser test findings and fixes during the run
- The first write run failed because the test clicked Save and then reloaded at once. The reload cancelled the in-flight POST. Fixed: each write waits for its POST response, and the test asserts status 200 (or 422 for the AT-16 refusal).
- A disable test looked up the reason field by its label, which did not resolve inside a closed `<details>`. Fixed: select by `name="reason"`.
- The AT-16 refusal shows `REGULATORY_LINK_REQUIRED` in the alert and returns HTTP 422. The version stays Draft.

### Oq-api tightening
`W3-G-lot-movement-missing` previously passed on any 4xx. It now expects **404 or 422** exactly. The first version ran as ANALYST and got 403 `FORBIDDEN_ROLE` before the lot lookup, so it did not test the missing-lot path. It now runs as `demo.qa` and gets 404 `NOT_FOUND` (no write).

### Live data left by the browser tests (SIMULATED)
The gated writes created SIMULATED rows in the live project. Each one now has `is_active = false`. None has an approved version or a regulatory link.
- `SIMULATED-3C1-PROBE` (a probe that created the spec only), `SIMULATED-3C1-MYAOX5JU`, `SIMULATED-3C1-MYAP4F6L`.
- The cleanup disabled the first two through the UI. Nothing was deleted (DEC-09). Those rows stay in the table as disabled SIMULATED records.

## 4. Decisions and reconciliations

- **Route discrepancy (open in memory): resolved.** The CSV's `/[locale]/tst/specs` means the folder `app/[locale]/tst/specs`. The `W1_PAGES` route is `/tst/specs` with no locale prefix, the same as every earlier page. The registry and nav use the no-prefix form. The `/spec/lib` route follows the same rule.
- **ANALYST:** the approved page limits ANALYST to specs and limits linked to their tasks. The schema has no such link. The API returns an empty list for ANALYST, and the pages show the empty state. Tracked as `GAP-3C1-ANALYST-SCOPE`.
- **Labels:** regulatory link status `Pending` and `Approved` are PROVISIONAL (not lab-confirmed). The DEC-57/60 label and the F5 `PROVISIONAL` list are unchanged. The LIMITS comparator list uses the four values in migration 0027 (`BETWEEN`, `GE`, `LE`, `QUALITATIVE`). The approved CSV also lists `==`, `PASS_FAIL`, `LIST`, which are F5 and remain PROVISIONAL. They are not implemented in 3C-1.
- **Migration 0032** only added what was needed: the approval link rule, the overlap rule, the read RPCs, and the link and disable RPCs. No change to 0001–0031 or the 1C files. The `2026-12-28` baseline is untouched.

## 5. Gaps and limits (new, all in `REQUIREMENTS_GAP_REGISTER.md`)

- `GAP-3C1-ANALYST-SCOPE` (High): ANALYST sees nothing until a spec-to-task link exists.
- `GAP-3C1-AUTH-APPROVER-READ` (Medium): the API read gate allows AUTH_APPROVER and LAB_DIRECTOR on spec reads, which is broader than the approved list for PG-SPEC-EFFECTIVE. The UI hides the page, but the API is the boundary. Owner decision needed.
- `GAP-3C1-AUTH-DELEGATION` (Medium): approval under delegation (AUTH_APPROVER) is not modelled. Only QA_OFFICER can approve.
- `GAP-3C1-REG-REFERENCES` (Medium): there is no UI to create `regulatory_references` (0 rows live). The AT-16 **success** path cannot be click-tested without a seeded reference. The test covers the refusal path only.
- `GAP-3C1-EFFECTIVE-EDIT` (Low): effective dates cannot be edited after creation. Overlap is checked at approval.

Not built in 3C-1, and stated here so nothing is assumed:
- **Offline read-only cache with `wipe_on_logout`** (the CSV's offline behaviour for each page). Not implemented. The pages are online-only.
- **STD-28 unified error catalogue:** pages show `ErrorState` with the API code. The full bilingual catalogue is not built.
- **Loading skeletons:** `loading.tsx` shows a status message, not a table skeleton.
- **Limit comparators `==`, `PASS_FAIL`, `LIST`** (F5, PROVISIONAL): not implemented.

## 6. Acceptance criteria status (unchanged rule: no status is upgraded by this station without evidence)

- **AT-16:** the server-side approval gate (link required) is **done and tested** (DB 16/16, UI refusal test). The UI success path is not tested (`GAP-3C1-REG-REFERENCES`). AT-16 closes in Wave 6 as owner file 12 says.
- **AT-17:** limits are frozen after approval (DB and UI). Closes in Wave 6.
- **AT-03 / AT-04 / AT-05:** remain **PARTIAL** until the Wave 3 screens exist. The M06 screens now exist, but the owner rule ties these to the full Wave 3 screen set. They stay PARTIAL.
- **AT-07:** partial in Wave 3, full in Wave 4 (unchanged).
- **AT-08:** complete within Wave 3 (unchanged).

## 7. Not done (by instruction)

- **3C-3 (M10) and any other station: not started.** Stopped here, per owner file 13.
- `GAP-3A-DIRECT-SELECT` **stays open**. It closes in 3C-2 (`dash/oos`, `dash/exec`, `dash/kpi`, `w1/options` move to `wf_*`, then direct SELECT is revoked on the five tables). `web/lib/w1/options.ts` is untouched, and no new direct select was added.
- The UI `ApiForm` `{}`-body check is for 3C-3 and 3C-5, not here. The new GET routes take no body.
- `origin/main` and production: not touched.
- Tokens and credentials: not printed. Token file left at mode 600. No secret is in the repo. Demo passwords are read by the test helper from the credentials file and never printed.
