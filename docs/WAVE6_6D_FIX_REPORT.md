# Wave 6 · Station 6D-FIX report (gap repair for 6C-1, 6C-2, 6C-3)

**Status:** READY for owner review. Wave close and the `main` promotion have NOT started and wait for the owner (DEC-109).
**Decision record:** DEC-109 in `docs/PROJECT_DECISIONS.md`. Gap status: `docs/REQUIREMENTS_GAP_REGISTER.md`.
**Evidence folder:** `tests/evidence/w6-6d-fix/` (the protected `tests/evidence/oq-latest/` was not touched).

## 1. What changed

### 1.1 Migration `0060_wave6_6d_gap_repairs.sql` (new; `0001–0059` unchanged)

- Dry run: `BEGIN` + full file + a final `DO` that raises the report, then rolled back. No SQL error. Report: 13 functions SECURITY DEFINER with `search_path=public`; 0 grants to `anon` or `PUBLIC`; `reception_rule_rows=1`; `new_tables_created=0`. Logs: `migration_0060_dry_run.log`.
- Live apply: full file, HTTP 201, post-check `reception_rule_rows=1`. Log: `migration_0060_live.log`. Caveat: the live log holds only the last statement's result, so the full post-check is evidenced by the dry-run report.
- Zero new tables. Zero direct grants (DEC-67). EXECUTE to `authenticated` only on the new functions. `AUDITOR` stays read-only. Derived roles have no `approve_sign` (DEC-58).

| Function | Change | Gap |
|---|---|---|
| `wf6_val_document_approve` | Non-VSR (URS, FS, DS) roles: QA_OFFICER, AUTH_APPROVER, LAB_DIRECTOR. Self-approval still refused (`SELF_APPROVAL_FORBIDDEN`, 42501). | 6C3-15 |
| `wf6_val_deviation_list` | + ANALYST, TECH_REVIEWER, AUTH_APPROVER | 6C3-16 |
| `wf6_val_deviation_disposition` | Recorder cannot dispose own deviation (`SELF_APPROVAL_FORBIDDEN`, 42501 → 403) | DEC-109 SoD |
| `wf6_list_regulatory_sources` | + ANALYST, AUTH_APPROVER | 6C1-01 |
| `wf6_list_regulatory_editions`, `wf6_list_regulatory_reviews` | + AUTH_APPROVER | 6C1-02 |
| `wf6_ai_ask` | Local deterministic answer (`answer_kind=DETERMINISTIC_LOCAL`), not persisted, no external provider | 6C1-06 |
| `wf6_off_list_history` | The caller sees their own refused attempts | 6C2-14 |
| `wf6_offline_operation_gate` | Records `created_by` on refusals | 6C2-14 |
| RECEPTION_OFFICER rule | `RECORD_NOTE`, `READ_CACHE`, 3600 s, wipe on logout | 6C2-06 |
| New `wf6_val_file_list` | Files list for LAB_DIRECTOR (replaces `wf5/documents` on PG-VAL-EVIDENCE) | 6C3-17 |
| New `wf6_list_regulatory_references` | Reference register (GET) | 6C1-03 |
| New `wf6_ai_search` | Local deterministic search over visible indexed sections (ACL applied) | 6C1-07 |
| New `wf6_off_list_all_devices` | All devices for SUPER_ADMIN, QA_OFFICER, AUDITOR | 6C2-03 |

### 1.2 Web (`web/`)

- New routes: `GET /api/v1/wf6/validation/files`, `GET /api/v1/wf6/ai/search?q=`, `GET /api/v1/wf6/offline/devices/all`. `GET` added to `/api/v1/wf6/regulatory/references`.
- Pages: PG-REG-REFS (list), PG-AI-SEARCH (search form and results), PG-AI-CHAT (shows the local answer), PG-OFF-STATUS (all devices for SUPER_ADMIN, QA_OFFICER, AUDITOR), PG-OFF-POLICY (save form for QA_OFFICER only; `max_age (seconds)`), PG-OFF-CACHE and PG-OFF-POLICY (unit in seconds), PG-VAL-EVIDENCE (files list), ValScreen role lists for URS/FS/DS approval and evidence.
- Sign-out: new `SignOutForm` client wrapper clears this browser's IndexedDB (drafts and cache) before the server action. Best effort; it does not block sign-out. No server-side wipe.
- Resolved gap notes removed from pages (GAP-6C1-03, 6C1-06, 6C1-07, 6C2-03, 6C2-06, 6C2-11, 6C2-13, 6C3-15, 6C3-16). Open gaps stay on the pages.
- `?status=FAILED`: the page reads the queue on the server. Verified through the same session API: 200, 2 rows, all `FAILED` (R13 below).

### 1.3 Test baselines (disclosed)

Two exact function-count baselines in the DB suites were raised for the new functions. This follows the rule used in DEC-105:
- `tests/db/station6a_m20_m18_tests.sql` (S6A-47): `wf6_off_%`/`wf6_ai_%` count 36 → 38 (`wf6_ai_search`, `wf6_off_list_all_devices`).
- `tests/db/station6a_m21_tests.sql` (S6A-54): `wf6_val_%` count 26 → 27 (`wf6_val_file_list`).

Both tests fail before the change, and the two fixed functions add exactly those counts. Each edit has a DEC-109 comment.

## 2. Gates (final build)

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | re-run on the final tree |
| `next build` | exit 0 | `next_build.log` |
| Smoke | **33 / 33** | `smoke.log` |
| OQ API ungated | **PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0** | `oq-ungated/api-results.json` |
| OQ API gated (`RUN_MUTATING_OQ=1`) | **PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0** | `oq-gated/api-results.json` |
| `run_db_suites.py` | exit 0, **0 FAIL**; `station6a_m21` 8/8; `oq_db_checks` 36 pass / 0 fail | `db_suites.json`, `db_suites.log` |
| Secret scan (changed files and `tests/evidence/w6-6d-fix/`) | no matches (token, key, and service-role patterns) | scan run before commit |
| Browser checks | **33 / 33**; could-not-load rows **0**; `/rest/v1/` **0**; HTTP 5xx **0** | `browser_checks.json`, `playwright_console.log` |

The 2 PARTIAL rows in OQ are AT-07 and AT-03 (W3 scope). 6D-FIX does not change them.

## 3. Browser checks

16 affected rows, each in `ar` and `en` (32 page loads), plus one gated SoD check. Each check passes only if: no "could not load" text, no `/rest/v1/` request, no 5xx, and the row's own check holds.

| Row | Page | Locale | Role | HTTP | could-not-load | /rest/v1/ | 5xx | Check | Result |
|---|---|---|---|---|---|---|---|---|---|
| R01 PG-REG-SOURCES | `/reg/sources` | ar | qa | 200 | 0 | 0 | 0 | list loads | PASS |
| R01 PG-REG-SOURCES | `/reg/sources` | en | qa | 200 | 0 | 0 | 0 | list loads | PASS |
| R02 PG-REG-EDITIONS | `/reg/editions` | ar | approver | 200 | 0 | 0 | 0 | list loads | PASS |
| R02 PG-REG-EDITIONS | `/reg/editions` | en | approver | 200 | 0 | 0 | 0 | list loads | PASS |
| R03 PG-AI-INSIGHTS | `/ai/insights` | ar | auditor | 200 | 0 | 0 | 0 | list loads | PASS |
| R03 PG-AI-INSIGHTS | `/ai/insights` | en | auditor | 200 | 0 | 0 | 0 | list loads | PASS |
| R04 PG-REG-REFS list | `/reg/refs` | ar | qa | 200 | 0 | 0 | 0 | list loads | PASS |
| R04 PG-REG-REFS list | `/reg/refs` | en | qa | 200 | 0 | 0 | 0 | list loads | PASS |
| R05 PG-AI-SEARCH | `/ai/search?q=sample` | ar | analyst | 200 | 0 | 0 | 0 | search runs · search_input=1 | PASS |
| R05 PG-AI-SEARCH | `/ai/search?q=sample` | en | analyst | 200 | 0 | 0 | 0 | search runs · search_input=1 | PASS |
| R06 PG-AI-CHAT | `/ai/chat` | ar | analyst | 200 | 0 | 0 | 0 | chat renders | PASS |
| R06 PG-AI-CHAT | `/ai/chat` | en | analyst | 200 | 0 | 0 | 0 | chat renders | PASS |
| R07 PG-OFF-STATUS all devices | `/off/status` | ar | qa | 200 | 0 | 0 | 0 | all devices | PASS |
| R07 PG-OFF-STATUS all devices | `/off/status` | en | qa | 200 | 0 | 0 | 0 | all devices | PASS |
| R08 PG-OFF-STATUS own devices | `/off/status` | ar | reception | 200 | 0 | 0 | 0 | own devices | PASS |
| R08 PG-OFF-STATUS own devices | `/off/status` | en | reception | 200 | 0 | 0 | 0 | own devices | PASS |
| R09 PG-OFF-POLICY QA form | `/off/policy` | ar | qa | 200 | 0 | 0 | 0 | form shown | PASS |
| R09 PG-OFF-POLICY QA form | `/off/policy` | en | qa | 200 | 0 | 0 | 0 | form shown | PASS |
| R10 PG-OFF-POLICY SUPER_ADMIN no form | `/off/policy` | ar | admin | 200 | 0 | 0 | 0 | no form · save_form=false | PASS |
| R10 PG-OFF-POLICY SUPER_ADMIN no form | `/off/policy` | en | admin | 200 | 0 | 0 | 0 | no form · save_form=false | PASS |
| R11 PG-OFF-CACHE max_age seconds | `/off/cache` | ar | reception | 200 | 0 | 0 | 0 | max_age (s) · unit_label=true | PASS |
| R11 PG-OFF-CACHE max_age seconds | `/off/cache` | en | reception | 200 | 0 | 0 | 0 | max_age (s) · unit_label=true | PASS |
| R12 PG-OFF-HISTORY own refusals | `/off/history` | ar | reception | 200 | 0 | 0 | 0 | list loads | PASS |
| R12 PG-OFF-HISTORY own refusals | `/off/history` | en | reception | 200 | 0 | 0 | 0 | list loads | PASS |
| R13 PG-OFF-FAILED status=FAILED | `/off/failed` | ar | qa | 200 | 0 | 0 | 0 | FAILED filter · api_status=200 shape=ok|data|correlation_id failed_rows=2 all_FAILED=true | PASS |
| R13 PG-OFF-FAILED status=FAILED | `/off/failed` | en | qa | 200 | 0 | 0 | 0 | FAILED filter · api_status=200 shape=ok|data|correlation_id failed_rows=2 all_FAILED=true | PASS |
| R14 PG-VAL-EVIDENCE file list | `/val/evidence` | ar | labdir | 200 | 0 | 0 | 0 | file list loads | PASS |
| R14 PG-VAL-EVIDENCE file list | `/val/evidence` | en | labdir | 200 | 0 | 0 | 0 | file list loads | PASS |
| R15 PG-VAL-PQ deviations ANALYST | `/val/pq` | ar | analyst | 200 | 0 | 0 | 0 | deviations load | PASS |
| R15 PG-VAL-PQ deviations ANALYST | `/val/pq` | en | analyst | 200 | 0 | 0 | 0 | deviations load | PASS |
| R16 PG-VAL-PQ deviations AUTH_APPROVER | `/val/pq` | ar | approver | 200 | 0 | 0 | 0 | deviations load | PASS |
| R16 PG-VAL-PQ deviations AUTH_APPROVER | `/val/pq` | en | approver | 200 | 0 | 0 | 0 | deviations load | PASS |

**SoD and 403 (gated, SIMULATED):** QA_OFFICER records a SIMULATED deviation and then disposes it → HTTP **403**, code **SELF_APPROVAL_FORBIDDEN**. PASS.

**Document approval self-approval:** refused in the database (`SELF_APPROVAL_FORBIDDEN`, 42501, in `0060`). The browser did not run an approval action, so this is evidenced by the database code, not by a browser test.

## 4. Gaps

Status per gap is in `docs/REQUIREMENTS_GAP_REGISTER.md`.

- **Closed:** GAP-6C1-02, 6C1-07 (no snippet text), 6C2-03, 6C2-06, 6C2-11, 6C2-13, 6C2-14 (browser checks page load only), 6C3-15 (database and UI; browser approval not run), 6C3-16, 6C3-17.
- **Partly closed:** GAP-6C1-01 (edit and disable still open), 6C1-03 (link, preview, download still open), 6C1-06 (citation text not shown), 6C2-08 (browser wipe only, no server-side wipe).
- **Open (not fixed in 6D-FIX):** GAP-6C1-11. DEPT_MANAGER scope for AI insights needs an owner decision, because the source tables have no department column. All other open gaps are unchanged.
- **DEFERRED (DEC-109):** GAP-6C3-01 to 13 and GAP-6C3-PROTOCOL-DOCTYPE.
- **Unchanged:** GAP-6C3-14 (no VSR approval RPC; `QA_SignOff` stays empty, DEC-49). AT-14 and AT-34 stay PARTIAL. Independent acceptance stays PARTIAL with one QA_OFFICER in the demo set.

## 5. Disclosures

1. **`docs/WAVE6_6C3_REPORT.md` §7 and §10 were not refreshed.** They still say "see final push record". This is not done in 6D-FIX. It is a separate item for the owner.
2. **Gated OQ output location.** The gated OQ evidence for 6C-3 is in `tests/evidence/oq-latest/`, not a `w6-6c3` folder. The 6D-FIX gated run is in `tests/evidence/w6-6d-fix/oq-gated/`. `oq-latest` was not touched.
3. **SIMULATED records written by the gated checks.** The SoD check created **6** SIMULATED deviations (one per gated run) (prefix `SIMULATED-6DFIX-`) and **0** projects (verified by a read-only query). Each is recorded as SIMULATED test data.
4. **Stale server.** A `next-server` from an earlier session, serving old code on port 3000, was found and stopped before the gates. Smoke, OQ, and browser checks ran against a fresh build.
5. **Migration live apply before review.** `0060` was applied live before the owner's review, as in DEC-108. The owner can still ask for a revert plan; none is prepared here.
6. **Not built:** no new tables, no external AI provider, no change to `0001–0059`.

## 6. Not done in this station (by design)

- Wave close and the `main` promotion. They wait for the owner's review of this report.
- `origin/main` stays at `51d5a5b`. The Ignored Build Step is unchanged.
