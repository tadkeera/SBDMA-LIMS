# Wave 6 · Station 6C-2 report (M20 Offline, 8 screens)

Date: 2026-12-27 (Asia/Aden). Branch: `staging/wave-6`. Decision: DEC-107 (`docs/PROJECT_DECISIONS.md`).
Scope: the 8 `PG-OFF-*` screens on `/api/v1/wf6/` only. No migration. Station 6C-3 is **not started**.

## 1. Result

| Item | Result |
| --- | --- |
| Screens built | 8 of 8 (`PG-OFF-STATUS`, `CACHE`, `DRAFTS`, `QUEUE`, `CONFLICTS`, `FAILED`, `HISTORY`, `POLICY`) |
| Browser role matrix | **192 / 192** (8 screens × 12 personas × `ar`/`en`: 96 `ar` RTL, 96 `en` LTR) |
| Browser flow tests | 4 of 4 (IndexedDB/offline sync, server gate, AT-26 and conflict, AUDITOR 403 probes) |
| Playwright 6C-2 run | **16 passed, 0 failed** (`tests/evidence/w6-6c2/playwright-w6c2.json`) |
| `/rest/v1/` browser calls | **0** |
| HTTP 5xx in browser run | **0** |
| `tsc --noEmit` | exit 0 |
| `next build` | exit 0 (`web/`, log `/home/user/work/next_build_6c2.log`) |
| Smoke | **33 / 33** |
| `run_db_suites` | exit 0, **0 FAIL** (`tests/evidence/w6-6c2/db_suites.json`) |
| OQ API ungated | **PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0** (`tests/evidence/w6-6c2/ungated/`) |
| OQ API gated (`RUN_MUTATING_OQ=1`) | **PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0** (`tests/evidence/w6-6c2/gated/`) |
| Secret scan (6C-2 files and evidence) | **0 secret hits** (see §7) |
| Manifest | **160 IMPLEMENTED / 13 SPECIFIED** (173 total) |
| Migrations | **None added.** `0001–0058` not edited. |

## 2. Screens and roles

Roles are the `pages.ts` list. They match the live DB guards (from `pg_proc`), except where GAP-6C2-11 says otherwise.

| Page ID | Route | Roles (page and nav) | Main API |
| --- | --- | --- | --- |
| PG-OFF-STATUS | `/off/status` | ANALYST, RECEPTION_OFFICER, SUPER_ADMIN, QA_OFFICER, AUDITOR | `devices` (own list), connection badge |
| PG-OFF-CACHE | `/off/cache` | ANALYST, RECEPTION_OFFICER | `cache-eligibility` |
| PG-OFF-DRAFTS | `/off/drafts` | ANALYST, RECEPTION_OFFICER | IndexedDB drafts, `queue` (manual sync) |
| PG-OFF-QUEUE | `/off/queue` | ANALYST, RECEPTION_OFFICER, SUPER_ADMIN, QA_OFFICER, AUDITOR | `queue`, `queue/[id]/result` |
| PG-OFF-CONFLICTS | `/off/conflicts` | ANALYST, RECEPTION_OFFICER, DEPT_MANAGER, QA_OFFICER, AUDITOR | `conflicts`, `propose`, `decision` |
| PG-OFF-FAILED | `/off/failed` | ANALYST, RECEPTION_OFFICER, SUPER_ADMIN, QA_OFFICER, AUDITOR | `queue`, `queue/[id]/retry` |
| PG-OFF-HISTORY | `/off/history` | ANALYST, RECEPTION_OFFICER, SUPER_ADMIN, QA_OFFICER, AUDITOR | `history` (`sync_audit_events`) |
| PG-OFF-POLICY | `/off/policy` | SUPER_ADMIN, QA_OFFICER, LAB_DIRECTOR, AUDITOR | `policies`, set-rule (QA_OFFICER in DB) |

Every screen has loading, empty, error and Forbidden states. Each screen shows the `ar` or `en` text, with `dir` set to `rtl` or `ltr`.

## 3. Offline layer (IndexedDB)

- `web/lib/offline/idb.ts` stores only unstructured drafts and queue drafts that the policy allows. It never stores session tokens, secrets, or blocked structured records.
- The UI shows an Online/Offline badge.
- Six blocked operations (ESIGN, APPROVE_RESULT, ISSUE_COA, CLOSE_OOS, RBAC_CHANGE, AUDIT_EXPORT) are refused client-side with `OFFLINE_OPERATION_PROHIBITED`. They are never written to IndexedDB. Flow evidence: `ESIGN` refused locally with nothing stored; `CLOSE_OOS` offline gave `blocked_saved: false`.
- Manual sync pushes allowed items to `/api/v1/wf6/offline/queue` on reconnect. Flow evidence: 2 drafts were restored after a reload, and 2 queue items were created with status `QUEUED`.
- Local wipe and the gate check are in `web/components/w6/OfflinePanels.tsx`.

## 4. Server gate (`wf6_offline_operation_gate`)

Evidence: `tests/evidence/w6-6c2/flows.json`, `server_gate`.

| Case | Result |
| --- | --- |
| Six blocked operations with `offline=true` | **403 `OFFLINE_OPERATION_PROHIBITED`** each. None returned 200. |
| Same operations with `offline=false` | 403 `OFFLINE_POLICY_NOT_ALLOWED` each. None returned 200. |
| Gate refusal visible in PG-OFF-HISTORY | Visible to QA_OFFICER. **Not visible to ANALYST** (GAP-6C2-14). |

The gate refusal is an audit row in `sync_audit_events`. It is read-only in the UI.

## 5. AUDITOR read-only (AT-26 and probes)

- AUDITOR sees the screens they are allowed to read. Write controls are not shown (`gate-check` and `retry` panel counts are 0).
- Seven write probes run as AUDITOR against **real objects** (an open conflict, a FAILED queue item, a throwaway device, and a policy): queue enqueue, device register, policy set, conflict propose, conflict decision, retry, device revoke. **All 7 return 403.** Codes: `DEVICE_NOT_OWNED`, `FORBIDDEN_ROLE`, `NOT_OWNER`. Evidence: `auditor-write-probes.json`.
- AT-26: device revoke returns 200, and a later sync from that device returns 409 `DEVICE_NOT_ACTIVE`.
- Conflict flow: result 200, propose 200, analyst decision 403, QA decision 200, final status `APPROVED`.

## 6. Registries and files changed

| File | Change |
| --- | --- |
| `web/lib/w1/pages.ts` | `"M20"` added to the module union. 8 `PG-OFF-*` entries (lines 175–182, `nav: true`). |
| `web/lib/nav.ts` | 8 nav entries (`offStatus` … `offPolicy`). Roles copied from `pages.ts`. |
| `web/lib/modules.ts` | **Not changed.** It lists only B2 table-read screens. 6C-1 made the same choice. |
| `web/lib/page-manifest.json` | 8 PG-OFF entries: `IMPLEMENTED (Station 6C-2, DEC-107, browser-tested SIMULATED-6C2)`. Totals 160 / 13. |
| `web/lib/offline/idb.ts` | New IndexedDB layer. |
| `web/components/w6/OfflinePanels.tsx` | New client panels. `data-testid` hooks: `device-select`, `gate-op`, `panel-msg`. |
| `web/components/w6/Notices.tsx` | `BlockedOffline` added. |
| `web/app/[locale]/off/*/page.tsx` | 8 pages. |
| `web/playwright.w6c2.config.ts` | Separate 6C-2 config. Output to `tests/evidence/w6-6c2/`. `web/playwright.config.ts` not reused. |
| `web/tests/e2e/w6c2/w6c2.spec.ts` | 12 matrix tests plus 4 flow tests. |

Smoke `T-APP-13` stays retargeted to `PG-VAL-PROJECT` (DEC-107, from 6C-1). `station5a` counter: not changed.

## 7. Defects found and fixed in 6C-2

1. **Gate refusal not announced as an alert.** `GateCheckPanel` set `ok: true` on a refusal, so the refusal rendered with `role="status"`. Fixed: `ok: false`. Found by the first Playwright run.
2. **AUDITOR probe returned 422, not 403.** The first run's `propose` probe against one conflict id returned 422. I did not isolate the cause. The probe was rewritten to create its own real objects (an open conflict, a FAILED item, a throwaway device) and to use them. All 7 write probes now return 403 on the final run. Evidence: `auditor-write-probes.json`. Migration `0058` (trigger `trg_w6_auditor_readonly`, verified present on all four M20 tables) is the DB-level guard for AUDITOR-only writes.
3. **Secret scan false start.** The first scan covered 4 files, because a sourced env script changed the working directory. The rerun covered 40 text files. Hits: 0 secrets. Two matches for the text `service_role` are test descriptions inside `db_suites.json` (for example "verify is executable by service_role only"), not credentials. No `service_role` appears in the 6C-2 UI or offline code.

## 8. Gap register (GAP-6C2-01 … 14)

Each gap is a named limitation shown on the page. No gap was fixed inside 6C-2 (owner rule). Status is **Open**. Owner triage is pending. Full text is in `docs/REQUIREMENTS_GAP_REGISTER.md` §5.

| Gap | Screen | Limitation |
| --- | --- | --- |
| 01 | QUEUE | No server batch sync route. |
| 02 | QUEUE | No cancel before sync. |
| 03 | STATUS | No all-devices read for SUPER_ADMIN, QA_OFFICER, AUDITOR (6B returns only the caller's devices). |
| 04 | CONFLICTS | No mandatory reason, no "resubmit as correction". |
| 05 | HISTORY | No export, no period or user filter, no offline view of the last 20 events. |
| 06 | DRAFTS | Live policy rule covers ANALYST only. RECEPTION_OFFICER drafts are refused `OFFLINE_POLICY_NOT_ALLOWED`. |
| 07 | CACHE | No route returns assigned task data to cache. |
| 08 | STATUS | No automatic wipe on sign-out (manual wipe only). |
| 09 | FAILED | Failure reason and trace code (STD-28) not joined to the item. |
| 10 | FAILED | No dismissal of a permanently rejected item. |
| 11 | POLICY | Save form shows for SUPER_ADMIN (CSV), but the DB restricts writes to QA_OFFICER. |
| 12 | POLICY | Role id shown, not role name. No per-rule change history. No Change Control route (AT-28). |
| 13 | CACHE/POLICY | `max_age` is read as seconds. Owner must confirm the unit. |
| 14 | HISTORY | Gate refusal audit rows carry no device id, so the owner cannot see their own refused attempts. |

## 9. Not verified, and limits

- `?status=FAILED` filter on the queue route: not confirmed against the route.
- The gated OQ run wrote SIMULATED rows under the OQ-W2 run prefix, as in earlier stations.
- The OQ and DB suites test the API and DB, not the UI. They ran on the final build.
- GAP-6C2-11 is a real mismatch between CSV and DB. It is not fixed here (owner rule: no gap fixes in 6C-2).
- No `0059` migration was needed, so no dry run was run for it.

## 10. Stop point

6C-2 is built, tested and gated. Stop here. 6C-3 has not started. The owner reviews this report before any 6C-3 work.
