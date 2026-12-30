# Station 1C report: Wave 1 UI, OQ and read-policy hardening

Status: **updated after the owner's formal decisions (DEC-67). Roll-up FAIL 0.** Commit and push are at the gate in §8. Nothing is committed. `git push` to `origin/main` is held for owner approval.
Scope: 24 Wave 1 pages under `/[locale]/...`, gated Wave 1 writes (AT-01, 02, 30, 31, 32), 12-page ANALYST forbidden-state checks, read-policy hardening (0018, 0019), OQ reports.
No tokens, passwords or keys are in this report or in the evidence files (scan done: only the public Supabase project URL matched, which is expected).

## 1. Run IDs (evidence files in this folder)

Run IDs use the sandbox UTC clock (`OQ-W1-<YYYYMMDD-HHMM>`). The sandbox clock reads 2026-12-30 UTC, which is 2026-12-27 in the owner's timezone as stated in the session. This is a clock-offset note only.

| Run ID | File | Content | Result |
|---|---|---|---|
| **OQ-W1-20261230-1419** | `w1-OQ-W1-20261230-1419.json` | **Final full run**, gated writes on (`RUN_MUTATING_OQ=1`) plus forbidden-state checks. Playwright default reporters (`e2e-results.json` matches) | 33 steps, 33 PASS |
| OQ-W1-20261230-1416 | `w1-OQ-W1-20261230-1416.json` | Full run with list reporter only (JSON reporter not written) | 33 PASS |
| OQ-W1-20261230-1414 | `w1-OQ-W1-20261230-1414.json` | Forbidden-state checks only | 12 PASS |
| OQ-W1-20261230-1412 | `w1-OQ-W1-20261230-1412.json` | Gated writes only (before the forbidden-state checks were added) | 21 PASS |
| aborted (in `aborted-attempts/`) | `w1-mutating-OQ-W1-20261230-1410.json`, `...-1411.json` | Early attempts. 1410 used the wrong expected status (200 vs 201); 1411 read the wrong recipient field. Both fixed; kept as evidence of the fixes | superseded |

Final run per-step detail is in `w1-OQ-W1-20261230-1419.json`. Each entry has `at`, `step`, `method`, `path`, `status`, `outcome`, `note`, `when`.
The gated test records are tagged SIMULATED (`notes`, `title` and `reason` prefix `OQ-W1-…`). Sample numbers created in the runs: SMP-2026-00430 (1411), SMP-2026-00435 (1412); the 1419 run's sample numbers are in its file.

## 2. Test matrix (final, after all fixes)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` (web) | exit 0 |
| Production build | `npx next build` (with `NEXT_PUBLIC_*` set, required at build) | exit 0 |
| DB integrity | `run_db_integrity_tests()` + `run_wave1_db_tests()` | **64/64** (39 + 25) |
| RLS | `tests/db/rls_tests.sql` (T-RLS-01..23 incl. 19b) | **24/24** |
| Smoke | `node tests/smoke.mjs` | **26/26** |
| OQ API | `node tests/oq-api.mjs` | **22 PASS, 25 SKIPPED, 0 FAIL** (skips carry reasons) |
| Playwright (all specs, gate on) | `RUN_MUTATING_OQ=1 npx playwright test` | **24 passed, 28 skipped, 0 failed** (52 tests: 40 generated + 12 forbidden-state) |
| OQ DB checks | `tests/db/oq_db_checks.sql` (AT-13 split into A and B, DEC-67) | 44 items: 35 PASS, 9 SKIPPED, **0 FAIL** |
| OQ roll-up | `python3 tools/oq_report.py` → `docs/validation/OQ_RUN_STATION_1C.md` | **PASS 3, PARTIAL 22, SKIPPED (NOT_IN_DEMO) 7, DEFERRED 2, FAIL 0** (AT-13 now PASS) |

The approved baseline `docs/validation/OQ_BASELINE_RUN_2026-12-28.md` is unchanged (restored from git after an accidental overwrite; `oq_report.py` now writes the Station 1C file).

## 3. Gated writes: what each AT covers (final run)

- **AT-01**: request created in Draft; stale submit refused with **409 VERSION_CONFLICT**; submit with current version; receive assigns `SMP-YYYY-NNNNN`; **evidence upload (PNG) with SHA-256 computed on the server equal to the local hash** (`hash_match=true`).
- **AT-02**: move to Under_Accession; rejection without a reason refused (**422**); stale version refused (**409**); rejection with reason recorded.
- **AT-30**: handover RECEPTION → ANALYST (recipient from `wf_handover_recipients`); recipient acknowledges; second acknowledgement refused (**409 ALREADY_ACKNOWLEDGED**).
- **AT-31**: direct PATCH and DELETE on `custody_events` refused (**403**) for RECEPTION and QA; row unchanged; QA correction creates a linked event (**201**) and the original stays.
- **AT-32**: mismatched seal at acknowledgement (Seal_Broken vs Seal_Intact) accepted (201); quality event `CUSTODY_NONCONFORMANCE` (Open) visible to QA; sample **On_Hold**; intake refused for RECEPTION while on hold (**403 FORBIDDEN**).

## 4. Security and open findings

### 4.1 OQ DB check AT-13: resolved by DEC-67 (split approved by owner)

The former check `no_anon_authenticated_grants_new_tables` is now two checks:
- **A `no_write_or_anon_grants_new_tables`**: no write grant to anon or authenticated, and no grant to anon, on the 11 Wave-0014 tables. PASS.
- **B `authenticated_select_only_on_allowlist_new_tables`**: authenticated holds SELECT only, and only on the 40-table allow-list; no USING (true) policy. PASS. A negative control (SELECT granted on `system_settings`, a table outside the list, inside a rolled-back DO block) makes B evaluate to false.

**Correction to the earlier diagnosis.** The stale grant was on `calculation_versions` only (authenticated SELECT from 0017, RLS on, analytics policy excludes ANALYST and AI_SERVICE). The earlier report named sync_devices, notifications and others, which are not in this check's 11-table list. That was wrong and is corrected here. Nothing was weakened: A and B are at least as strict as the old check for write and anon access.

### 4.2 GAP-W1-ANALYST-SAMPLES-SCOPE (open, mandatory before Wave 2 exit)

ANALYST can read every sample (`samples` policy = `view`). The approved page spec limits ANALYST to samples assigned to them. Enforcing it now would break RLS test T-RLS-03 and smoke test T-APP-09, because DEMO-S-0001 has no ANALYST assignment. Per the owner's fallback, `samples` is unchanged and the gap is logged in DEC-66 and in the data dictionary.

### 4.3 GAP-W1-UI-FORM-E2E (open, logged by DEC-67)

The gated Playwright writes call `/api/v1` directly with each persona's session token. They do not drive the React forms. Form-level browser write tests are not yet built. To close in Wave 2 for the Wave 2 forms, and retrofitted to the Wave 1 forms.

### 4.4 Closed in this station

- `test_requests` readable by ANALYST (requester_id blinding, BR-15): **closed by 0019**, tested by T-RLS-22 and T-RLS-23. Side effect: the register page shows a blank request_no for ANALYST (the sample row itself is unaffected).
- AI_SERVICE and ANALYST exclusions (0018): tested by T-RLS-17..19b.

### 4.5 Forbidden-state checks (12 pages, ANALYST)

12/12 pass in run OQ-W1-20261230-1419 and in 1414. Each page shows the permission message (`role="alert"`) and renders no table. The list is generated from `web/lib/w1/pages.ts` by `tools/gen_oq_specs.py` (the generator asserts exactly 12). The routes: `/dash/exec`, `/dash/kpi`, `/dash/dept`, `/dash/oos`, `/dash/workload`, `/smp/req-list`, `/smp/req-new`, `/smp/intake`, `/smp/accession`, `/smp/locations`, `/smp/reject`, `/rpt/custody`.

## 5. Not covered yet (stated, not hidden)

1. **Happy-path UI form clicks.** Logged as GAP-W1-UI-FORM-E2E (§4.3, DEC-67).
2. **Locations.** One SIMULATED row `OQ-W1-LOC-01`, seeded by `tools/seed_w1_oq_fixture.py` (idempotent, verified by two runs returning the same ID). The app has no write path for locations yet.
3. **Orphaned evidence objects.** If registration fails after upload, the object stays in the bucket and the failure is logged `{event, storage_key, content_hash, correlation_id, error}`. Admin reconciliation is Wave 5 backlog.
4. **Offline caching** stays an open gap until Wave 6 (M20).
5. **Node 20 deprecation warning** from supabase-js during the server run. Node 22 is a Wave 5 or CI/Vercel task (does not block 1C).
6. **Sign-offs.** `QA_SignOff` is blank (DEC-49). No lab, QA, IT or Security sign-off is recorded.
7. **Stale smoke wording.** T-APP-26 text still says "redirects to /login"; the check passes (redirect to the locale login page, status 307).

## 6. Files changed in this station (for review)

- Migrations: `supabase/migrations/0019_wave1_test_requests_analyst_block.sql` (new). 0017 and 0018 were already in the workspace.
- DB tests: `tests/db/rls_tests.sql` (T-RLS-22, T-RLS-23, seed row in the rolled-back transaction). `tests/db/integrity_tests.sql` (comment on T-DB-09 only; the allow-list is unchanged from 0017).
- App: `web/lib/nav.ts` (`localizedHref`), `web/app/[locale]/dashboard/layout.tsx` (uses it), `web/app/api/v1/samples/[id]/evidence/route.ts` (direct RPC, structured failure log).
- OQ generator and specs: `tools/gen_oq_specs.py`, `tools/oq_templates/w1_gated_writes.ts`, `tools/oq_templates/w1_forbidden_states.ts`, `web/tests/e2e/oq/helpers.ts`, regenerated `web/tests/e2e/oq/*.spec.ts`.
- Reports and tools: `tools/oq_report.py` (new output file), `web/tests/oq-api.mjs` (header), `tools/seed_w1_oq_fixture.py` (new).
- Docs: `docs/PROJECT_DECISIONS.md` (DEC-66), `docs/architecture/DATA_DICTIONARY.md` (addendum), `docs/validation/OQ_RUN_STATION_1C.md`, `docs/architecture/AT_COVERAGE_MAP_STATION_1C.csv`.
- Git: `.gitignore` excludes `web/AGENTS.md` (never committed).

## 7. Owner decisions (resolved)

1. AT-13 stale DB check: **split approved** (DEC-67). Resolved in §4.1.
2. T-DB-09 expansion 21 to 40: **formally confirmed** (DEC-67). Table list and predicate summary in `docs/architecture/DATA_DICTIONARY.md`.
3. Migration 0019 and GAP-W1-ANALYST-SAMPLES-SCOPE: **approved**; the gap is a mandatory exit gate for Wave 2 (DEC-67).
4. GAP-W1-UI-FORM-E2E: **logged** (DEC-67).

## 8. Commit and push gate

Conditions set by the owner: 0 FAIL on all checks; `git diff --cached` clean (migrations 0017 to 0019 staged and matching live, `web/AGENTS.md` excluded, no secrets or credential files staged). Result of the staging check and the push are recorded in the final session report.

Checks completed for the push gate:
- OQ roll-up regenerated: FAIL 0 (`docs/validation/OQ_RUN_STATION_1C.md`).
- `next build`: exit 0 (proxy/middleware and all routes compiled).
- Staging: 105 files staged. Migrations 0017, 0018, 0019 staged; live catalog matches each (0017 calculation_versions grant, 0018 custody_events AI_SERVICE exclusion, 0019 test_requests ANALYST exclusion). `web/AGENTS.md` excluded (ignored by root `.gitignore`). No `.env`, credential, or token file staged. Content scan of the staged set against the credential-file values: no hits.
- Not pushed. Not committed. Vercel settings untouched. No production deployment triggered.

