# Wave 6 · Station 6B report · API layer (M17–M21) · DEC-105

Owner file (37). Scope: the `/api/v1/wf6/` API only. No UI, no IndexedDB (those are 6C-1 to 6C-3). Stop after this close; 6C-1 not started.

## 1. Status

- **6B: closed on the API scope**, conditional on Vercel READY for the pushed SHA (recorded in the reply to the owner).
- **6A: still PARTIAL** on AT-14 and AT-34 until QA runs OQ/PQ (DEC-49). Its DB scope closed with batch 2 (`f85677b`).
- **QA_SignOff:** empty (DEC-49).

## 2. What was built

| Item | Result |
|---|---|
| Endpoints | 65 in 49 route files under `web/app/api/v1/wf6/` (48 generated plus `ai/output-requests`) |
| Shared layer | `web/lib/server/wf6.ts` (RPC wrapper, SQLSTATE mapper, no raw PostgreSQL text) and `web/lib/domain/wave6.ts` (zod schemas and the one SQLSTATE→HTTP table) |
| Migration `0057` | `wf6_list_regulatory_editions`, `wf6_list_regulatory_reviews`, `wf6_ai_list_models`. Live. Dry run HTTP 201. Closes the read gap on three tables with no read path. |
| Migration `0058` | `trg_w6_auditor_readonly` on `sync_devices`, `sync_queue_items`, `sync_conflicts`, `offline_policy_rules`. AUDITOR-only users get 403. Live. Dry run HTTP 201 (4 triggers, 0 anon-exec, 1 authenticated-exec). |

Zero new tables. Zero direct table grants (DEC-67). EXECUTE to `authenticated` only.

## 3. Error model

- SQLSTATE to HTTP, one table (`wave6.ts`, used by `wf6.ts`): `42501` → 403 `FORBIDDEN_ROLE`; `55000` → 409 `STATE_CONFLICT`; `22023`, `23514`, `P0002` → 422 (`INVALID_INPUT`, `CHECK_VIOLATION`, `NOT_FOUND`).
- Refusal codes (`BLOCKED:*`, `OFFLINE_OPERATION_PROHIBITED`, `SELF_APPROVAL_FORBIDDEN`, `SESSION_NOT_OWNED_OR_CLOSED`) map to 403 or 409, never 200.
- **P0002 decision:** 422, not 404. The owner rule allows only 403, 409, or 422 for refusals. The earlier conflict is closed.
- Bad JSON → 400 `BAD_JSON`. Bad path id → 422. Unmapped SQLSTATE → 500 `INTERNAL` with a fixed message. The server log keeps only the SQLSTATE.

## 4. Gates and evidence

| Gate | Result | Evidence |
|---|---|---|
| HTTP API test (54 checks) | **54/54 PASS** | `tests/evidence/w6-6b/http_6b.log`, `.json`; test `tests/w6-6b/http_6b.mjs` |
| Full DB suite (`run_db_suites.py`) | exit 0, **0 FAIL** | `tests/evidence/w6-6b/db_suites_6b.log`, `.json` |
| Route ↔ catalog check | **65/65 blocks, 0 problems** (names live, keys valid, required params sent) | `tests/evidence/w6-6b/route_rpc_verify.log`; script `tests/w6-6b/verify_routes_vs_pg_proc.py` |
| Migration `0049` reconciliation | 4/4 functions match, SoD triggers enabled, EXECUTE to `authenticated` only | `tests/evidence/w6-6b/reconcile_0049.log` |
| `tsc --noEmit` | exit 0 | `/home/user/work/tsc_6b_d.log` |
| `next build` | exit 0 | `/home/user/work/next_build_6b_2.log` |
| Smoke (`web/tests/smoke.mjs`) | **33/33** | `/home/user/work/smoke_6b.txt` |
| OQ API, ungated (`--out`, `oq-latest` not touched) | **69 PASS, 0 FAIL, 34 SKIPPED** (gated, need `RUN_MUTATING_OQ=1`), 2 PARTIAL (6A/6B scope) | `tests/evidence/oq-ungated/api-results-6b.json` |
| Secret scan (value-based, 1134 files) | **0 hits** | run at push time |

Static checks: `service_role` in 6B files: 0. `T-APP-17` still in `wf4.ts`. `0001`–`0052` unchanged. New `page.tsx` under `wf6`: 0.

## 5. Findings during the close (disclosed)

1. **AUDITOR could write M20 rows** (found by 6B-B6 in the HTTP test). The 0053 write functions include AUDITOR. Fixed by `0058` as a new migration, not an edit to 0053. The owner rule says AUDITOR writes return 403.
2. **The 6A structural test S6A-47 had a baseline count of 35 functions.** `wf6_ai_list_models` (0057) makes it 36. The count was updated to 36, with a comment. The trigger count (22) is unchanged, and the 4 new guards are checked separately.
3. **`validation_projects.owner_id` is nullable in the DB.** The test had used a placeholder owner. The API now accepts null.
4. **Test fixes (not product changes):** account emails corrected; raw invalid JSON sent for the 400 check; offline mode `READ_CACHE` (a valid value); a draft reason of at least 5 characters (the DB check, `ai_pdf_extractions_reason_check`, refused the 4-character value, which was correct); the document approval test now uses QA_OFFICER, which is the role rule for URS (the lab director is refused with 403 FORBIDDEN_ROLE, as the role rule requires).

## 6. Not done in 6B (by scope)

- No UI screens and no IndexedDB (6C-1 to 6C-3).
- AT-14 and AT-34 remain PARTIAL (QA runs OQ/PQ).
- The gated OQ checks (34) were not run. They need `RUN_MUTATING_OQ=1` and write to `oq-latest`.

## 7. Open items for the owner

- **DEC-104 conflict.** The owner memo asked DEC-104 to record the batch-1 deviations and the dpl closure. The existing DEC-104 row records batch 2. The batch-1 record stays as written in DEC-103 and `WAVE6_6A_REPORT.md` §8. Confirm whether a separate DEC is wanted.
- The `dpl_Apad7XERszqtoqqkhdxBmt4EBuET` closure is recorded in DEC-104/DEC-105 as closed, not open.
- Delete `/home/user/uploads/Supabase-vercel-github access token.txt` at session end (Directive 38).
