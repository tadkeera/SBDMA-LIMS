# Wave 6 · Station 6C-1 report — M17, M18, M19 screens (12 screens)

**Status: 6C-1 built and tested on the browser and API scope. Stop point: report shared, 6C-2 (M20) and 6C-3 (M21) not started.**
Owner file (38). Decision record: DEC-106. Base: `3fb3b16` (6B closed, Vercel READY `dpl_6e4fGkpoQR5JAXmw1cfBzqYAUWtk`). The 6C-1 commit SHA and its Vercel state are recorded in `docs/SESSION_HANDOFF.md` and in the reply.

## 1. Scope

The 12 approved screens from `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`, and nothing else.

| Page ID | Route | Module | Roles (approved CSV, page gate) | Write form shown to | Reads / writes via |
|---|---|---|---|---|---|
| PG-REG-SOURCES | `/reg/sources` | M17 | QA_OFFICER, DEPT_MANAGER, TECH_REVIEWER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR, ANALYST | QA_OFFICER | `wf6/regulatory/sources` GET, POST |
| PG-REG-EDITIONS | `/reg/editions` | M17 | QA_OFFICER, AUTH_APPROVER, LAB_DIRECTOR, DEPT_MANAGER, TECH_REVIEWER, AUDITOR | QA_OFFICER (edition and review) | `wf6/regulatory/editions`, `reviews`, `sources` |
| PG-REG-REFS | `/reg/refs` | M17 | QA_OFFICER, DEPT_MANAGER, TECH_REVIEWER, AUTH_APPROVER, AUDITOR, ANALYST | QA_OFFICER | `wf6/regulatory/references` POST only |
| PG-REG-LICENSE | `/reg/license` | M17 | QA_OFFICER, SUPER_ADMIN, LAB_DIRECTOR, AUDITOR | none (read-only) | `wf6/regulatory/editions` GET |
| PG-RES-USAGE | `/res/usage` | M19 | INSTRUMENT_OFFICER, DEPT_MANAGER, LAB_DIRECTOR, QA_OFFICER, AUDITOR | alert acknowledge (not AUDITOR) | `wf6/resources/snapshots`, `alerts`, `alerts/{id}/acknowledge` |
| PG-AI-CHAT | `/ai/chat` | M18 | all 12 M18 roles | session, ask, rate, close; output-gate test | `wf6/ai/sessions`, `sessions/{id}/questions`, `messages/{id}/feedback`, `sessions/{id}/close`, `wf6/ai/output-requests` |
| PG-AI-SEARCH | `/ai/search` | M18 | all 12 M18 roles | none | `wf6/ai/sources` GET (no search route) |
| PG-AI-SOURCES | `/ai/sources` | M18 | all 12 M18 roles; manage: QA_OFFICER, SUPER_ADMIN | source register, indexing, models (by role) | `wf6/ai/sources`, `sources/{id}/indexing`, `models`, `models/{id}/enabled` |
| PG-AI-PDF | `/ai/pdf` | M18 | QA_OFFICER, RECEPTION_OFFICER, DEPT_MANAGER, TECH_REVIEWER | draft save (all four); reject (QA_OFFICER) | `wf6/ai/pdf-drafts`, `pdf-drafts/{id}/reject` |
| PG-AI-OOS | `/ai/oos` | M18 | QA_OFFICER, TECH_REVIEWER, DEPT_MANAGER, AUTH_APPROVER, LAB_DIRECTOR | none (advisory read) | `wf6/ai/oos/{id}/summary` GET |
| PG-AI-INSIGHTS | `/ai/insights` | M18 | LAB_DIRECTOR, QA_OFFICER, DEPT_MANAGER, AUDITOR | none | `wf6/ai/insights` GET |
| PG-AI-FEEDBACK | `/ai/feedback` | M18 | all 12 M18 roles (rating own answers); lists: QA_OFFICER, SUPER_ADMIN, AUDITOR | rating (all M18 roles) | `wf6/ai/policy-events`, `wf6/ai/feedback` GET, `messages/{id}/feedback` |

Registry: `web/lib/w1/pages.ts` (12 entries, `module` union extended with M17, M18, M19), `web/lib/nav.ts` (12 entries with the same roles), `web/lib/page-manifest.json`: **152 IMPLEMENTED, 21 SPECIFIED** (was 140 and 33). The 12 entries are tagged `IMPLEMENTED (Station 6C-1, DEC-106, browser-tested SIMULATED-6C1)`.

## 2. What was built

- `web/app/[locale]/reg/{sources,editions,refs,license}/page.tsx`, `web/app/[locale]/res/usage/page.tsx`, `web/app/[locale]/ai/{chat,search,sources,pdf,oos,insights,feedback}/page.tsx`: server components. Every read goes through `apiGet("/api/v1/wf6/...")` from `web/lib/w1/serverApi.ts`. The guard is `guard(route)` from `web/lib/w1/core.ts`. Rendering uses `web/lib/w1/ui.tsx` (Frame, Table, Section, ErrorState, Std21).
- `web/components/w6/ActionPanel.tsx`: client form for one `/api/v1/wf6` call (POST, or GET with a path id). It sends JSON only, skips empty optional fields (the zod schemas are `.strict()`), and shows only whitelisted refusal texts. Raw server text is never shown. `ApiForm.tsx` was not reused: ActionPanel was written for the wf6 envelope (`ok`, `data`, `error.code`). Whether ApiForm could have been reused was not evaluated.
- `web/components/w6/ChatPanel.tsx`: session start, question, rating, close. It shows only what the API returns.
- `web/components/w6/Notices.tsx`: `AdvisoryBanner` (label "Advisory Only — Local Deterministic Engine" in both languages, Arabic line added in `ar`), and `Gap` (a named API limitation on the page).
- Form field names were checked against the zod schemas in `web/lib/domain/wave6.ts` before the build (editions, references, feedback, sources, models, sessions, PDF drafts).
- Smoke `T-APP-13` retargeted from `PG-REG-SOURCES` (now built) to `PG-VAL-PROJECT` (still SPECIFIED). Disclosed per owner file (38).

## 3. Owner rules kept

- No browser call to `/rest/v1/`: the browser test counted 0 across all 288 page loads. `ActionPanel.tsx` has one comment containing the text; it is not a call.
- No migration in 6C-1. `0001`–`0058` unchanged. No table, grant or `EXECUTE` change.
- `service_role` not referenced in any 6C-1 or 6B file. `T-APP-17` is still in `web/lib/server/wf4.ts`.
- No external AI provider is called. Every M18 page shows the advisory label. PDF drafts are saved as drafts only (`is_binding = false`, review pending human review), and nothing is applied to a structured table.
- Blocked AI actions return the refusal and are logged in `ai_policy_events`, visible in PG-AI-FEEDBACK (§5).
- `origin/main` stays at `51d5a5b`. `Ignored Build Step` not touched. Push target `origin/staging/wave-6` only.
- Offline operations are not exposed in 6C-1 (no M20 screens).
- Port 3000 is freed after the gates (§8).

## 4. Browser evidence: role matrix (`tests/e2e/w6c1/w6c1.spec.ts`)

Each of the 12 personas (one role each, verified in `public.user_roles`) visited each of the 12 screens in `ar` and `en`: **288 rows, 288 PASS**, 0 failures.

| Check | Result |
|---|---|
| HTTP status of each page | 200 on all 288 |
| `html dir` | `rtl` on all 144 `ar` loads, `ltr` on all 144 `en` loads |
| Roles with access (approved CSV) | 178 rows show the page; 110 rows show the standard Forbidden state (`role="alert"`, "You do not have permission …" / "لا تملك صلاحية …") |
| Advisory banner on M18 pages | present on every allowed M18 page; absent on denied ones (same pass rule) |
| Requests to `/rest/v1/` from the browser | 0 |
| HTTP 5xx | 0 |

Per-persona rows: `tests/evidence/w6-6c1/matrix-<persona>.json`.

**Allowed role, API refused (8 rows).** These pages show the standard error state ("Could not load …") instead of data, because the 6B API refuses that role. They are the API gaps GAP-6C1-01, -02 and -11 (§6):

| Persona (role) | Page | Languages |
|---|---|---|
| analyst (ANALYST) | `/reg/sources` | ar, en |
| approver (AUTH_APPROVER) | `/reg/sources` | ar, en |
| approver (AUTH_APPROVER) | `/reg/editions` | ar, en |
| dept (DEPT_MANAGER) | `/ai/insights` | ar, en |

## 5. Other browser and API evidence

- **AUDITOR writes return 403** (`auditor-write-probes.json`): `POST /api/v1/wf6/regulatory/sources`, `POST /api/v1/wf6/resources/alerts/{id}/acknowledge`, and `POST /api/v1/wf6/ai/models`. All three: `403 FORBIDDEN_ROLE`. The probes were made with valid bodies, so the role check is the refusal cause. No row was written.
- **Blocked AI action** (QA_OFFICER, `blocked-action-en.png`, `policy-events-en.png`): choosing `APPROVE` on PG-AI-CHAT shows "Output refused: this action is blocked for AI output, and the event was logged in the policy-event register." The PG-AI-FEEDBACK policy-violation view then shows the `APPROVE` row from `ai_policy_events`.
- **Advisory chat** (QA_OFFICER, `chat-session-en.png`, `playwright_run2_chat.log`): start a session, ask a question, rate the answer ("Rating recorded."), close the session ("Session closed."). The page states that the answer text is not returned by the 6B API (GAP-6C1-06).

## 6. API gaps for 6C-1 (recorded in `docs/REQUIREMENTS_GAP_REGISTER.md` §4)

GAP-6C1-01 (sources), -02 (editions read for AUTH_APPROVER, register only), -03 (references list), -04 (licence update), -05 (usage: bottleneck read and report export), -06 (chat answer text), -07 (no search route), -08 (no document picker, chunk or checksum view), -09 (no PDF upload or automatic extraction), -10 (OOS summary has no per-sentence citations or export), -11 (insights: no period filter; DEPT_MANAGER refused by the API), -12 (no per-user feedback read, no policy-event export).

Also: the 6B API has no update or disable route for regulatory sources, and no OOS export route.

## 7. Deviations and disclosures

1. **Page roles follow the approved CSV.** Three API gates are narrower than the CSV (§4, 8 rows). The page shows the standard error state; the API remains the authority. Not changed in 6C-1: a change would need a new migration, which the owner did not approve.
2. **PG-AI-FEEDBACK** is open to all 12 M18 roles (as the CSV says for rating). The policy-violation and feedback lists are limited to QA_OFFICER, SUPER_ADMIN and AUDITOR on the page and in the API.
3. **Stale file removed.** `web/app/api/v1/ai/output-requests/route.ts` (untracked, outside `/api/v1/wf6`) duplicated the real route `web/app/api/v1/wf6/ai/output-requests/route.ts`. It was not in the 6B verified set. Deleted. The wf6 route is unchanged.
4. **DEC-105 endpoint count corrected.** DEC-105 says "65 endpoints". The 49 route files under `/api/v1/wf6` contain **66 HTTP method handlers** (grep of `export async function GET|POST|…`). The route-to-RPC check (`tests/evidence/w6-6b/route_rpc_verify.log`) reports 66 blocks, 66 distinct functions, 0 problems. No route was added or removed; the count in DEC-105 was understated. Recorded in DEC-106.
5. **6B evidence files committed with this station.** `tests/w6-6b/verify_routes_vs_pg_proc.py` (regex widened to `wf_`, `wf6_`, `w6_`) and `tests/evidence/w6-6b/route_rpc_verify.log` (regenerated) were changed after `3fb3b16`. Committed here, with no code change.
6. **ActionPanel instead of ApiForm.** See §2.
7. **Smoke run:** one run failed with `SocketError: other side closed` (a keep-alive race while the browser run was loading pages). The server returned 200 to a direct request. Rerun: 33/33 PASS (`smoke_6c1.txt`).
8. **Browser spec, first run:** 14 of 15 PASS. The failing test had a locator bug (`Useful` matched `Not useful`); the app reached that step. Fixed with `exact: true`, and the chat test was rerun alone: PASS (`playwright_run2_chat.log`). The first-run summary is in `playwright_run1_summary.txt`.
9. **Playwright JSON reporter** wrote no file in this version. Matrix rows are in `matrix-<persona>.json`; the console output is summarised in `playwright_run1_summary.txt`.
10. **Simulated rows kept (DEC-09):** chat sessions and messages (including one failed-test run), the `APPROVE` policy event, and the gated OQ rows. Nothing was deleted. The AUDITOR probes wrote nothing.
11. **`0049` reconciliation** (`tests/w6-6c1/reconcile_0049.py`, read-only `SELECT`): the four `0049` functions match their repo text (after whitespace normalisation) and both SoD triggers are enabled. Other objects of `0049` were not reconciled in this station.
12. **Port:** `web/playwright.w6c1.config.ts` writes only to `tests/evidence/w6-6c1/`. The OQ config (`tests/evidence/oq-latest`) was not used.

## 8. Gates

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | `tsc_6c1.log` |
| `next build` | exit 0, 12 new routes listed | `next_build_6c1.log` |
| Smoke | **33/33** | `smoke_6c1.txt` |
| Browser role matrix | **288/288** rows PASS; AUDITOR probes 3/3 403; blocked-action and chat flows PASS | `matrix-*.json`, `auditor-write-probes.json`, `playwright_run2_chat.log`, screenshots |
| `tools/run_db_suites.py` | **0 FAIL** in every suite (integrity 64, rls 25, wave2 31, station2c…station6a_m21 all pass, station5a 45/45 unchanged, oq_db_checks 36 PASS) | `db_suites_6c1.json`, `db_suites_6c1.log` |
| OQ API ungated (`--out`) | 69 PASS, 0 FAIL, 34 SKIPPED, 2 PARTIAL (same as 6B) | `api-results-ungated.json`, `oq_ungated.log` |
| OQ API gated (`RUN_MUTATING_OQ=1`, `--out`) | 89 PASS, 0 FAIL, 20 SKIPPED, 2 PARTIAL | `api-results-gated.json`, `oq_gated.log` |
| `0049` reconcile (read-only) | PASS: 4/4 bodies match, 2/2 triggers enabled | `reconcile_0049.log` |
| Secret scan (value-based) | 0 hits over 512 files | `secscan_6c1.txt` |
| Static checks | `service_role` in 6C-1/6B files: 0; `0001`–`0058` unchanged; no migration added; `origin/main` at `51d5a5b` | git |
| Port 3000 | freed after the gates | see §9 |

`station5a` counter unchanged (45/45). No counter change to document.

## 9. Not done in 6C-1

- M20 (PG-OFF-* and the IndexedDB layer): 6C-2. M21 (13 PG-VAL-* screens): 6C-3. Not started.
- AT-14 and AT-34 stay PARTIAL until QA runs OQ/PQ (DEC-49). `QA_SignOff` stays empty.
- The ANALYST and AUTH_APPROVER reads, the references list, and the other gaps in §6 are open.
- Role-set review of `PG-VAL-*` (6A report §3 item 5) is still open.

## 10. Delivery

- Pushed: commit `6fd55e6` (full `6fd55e60df15a147608d0d6a77e262124a07114d`) to `origin/staging/wave-6` only. `origin/main` untouched at `51d5a5b`.
- Vercel (project `sbdma-lims`, `prj_KR8b5HhohDtbtBXmakjKGGJ0HEb9`): deployment `dpl_BrAFRJ77FyXuQmqp8ttRz28d77Ar` for `6fd55e6` is **READY** (build about 33 s). Branch alias `sbdma-lims-git-staging-wave-6-tadkeeras-projects.vercel.app` assigned.
- Not checked: the sandbox `website-9bcdcb01` state. No tool in this session reaches that sandbox; it must be checked and stopped by the owner or in the next session.

## 11. Next step

The owner reviews this report. After approval, 6C-2 (M20, 8 screens) starts in a new station. The port and server are stopped at the end of this station.
