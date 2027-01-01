# Wave 5 · Station 5C-1 · UI for M15 (Admin and security) · DEC-96

Status: **executed, stopped before 5C-2** (owner instruction, DEC-96). Evidence: `tests/evidence/w5-5c1/`. Tests tagged `SIMULATED-5C1` (DEC-09). `QA_SignOff` empty (DEC-49). `require_mfa_aal2 = false`.

## 1. Scope delivered

The plan (`docs/WAVE5_PLAN.md` §3) says "12 screens". Its M15 table lists 11 page IDs. The twelfth is `PG-SEC-SETTINGS` from the page-spec master (`docs/PAGE_SPEC_MASTER_APPROVED_173.csv`, 12 rows with module M15). The 12 screens below are the 5C-1 scope. All 12 are in one station. No split into sub-stations was needed.

| # | Page ID | Route | Page gate (`lib/w1/pages.ts`) | Content |
|---|---|---|---|---|
| 1 | PG-RPT-AUDIT | /rpt/audit | AUDITOR, SUPER_ADMIN (D-5C1-2) | Audit table, CSV export (`*-PROVISIONAL.csv`, STD-21 header) |
| 2 | PG-ADM-USERS | /adm/users | SUPER_ADMIN | Read only (GAP-W5-USER-WRITES) |
| 3 | PG-ADM-ROLES | /adm/roles | SUPER_ADMIN | Read only |
| 4 | PG-ADM-PERM | /adm/perm | SUPER_ADMIN, AUDITOR, QA_OFFICER | Reference read (DEC-94) |
| 5 | PG-ADM-ROLEMATRIX | /adm/rolematrix | SUPER_ADMIN | Grant or revoke one mapping (write, via `wf_set_role_permission`) |
| 6 | PG-ADM-AUDIT | /adm/audit | SUPER_ADMIN, AUDITOR | Audit table, read only |
| 7 | PG-ADM-LOGINS | /adm/logins | SUPER_ADMIN, AUDITOR | Login history. Ends the caller's own session (D-5C1-6) |
| 8 | PG-ADM-BACKUP | /adm/backup | SUPER_ADMIN | Backup runs and restore tests. Run a logical snapshot (SUPER_ADMIN) |
| 9 | PG-ADM-MONITOR | /adm/monitor | SUPER_ADMIN (D-5C1-1) | Monitoring snapshots. Capture (SUPER_ADMIN) |
| 10 | PG-ADM-FLAGS | /adm/flags | SUPER_ADMIN (D-5C1-1) | Feature flags. Enable or disable (SUPER_ADMIN) |
| 11 | PG-ADM-SETTINGS | /adm/settings | SUPER_ADMIN, AUDITOR (D-5C1-1) | System settings, read only (D-5C1-5) |
| 12 | PG-SEC-SETTINGS | /sec/settings | SUPER_ADMIN, AUDITOR (D-5C1-1) | Security settings, read only (no separate table, DEC-94 §2e) |

Every screen: `ar` (RTL) and `en` (LTR), server-side guard (`guard`), data read through `/api/v1/wf5/` with the caller's cookie forwarded, the "Forbidden" state for a refused page, an error state for a failed read, and an empty state. No client-side Supabase call. No `/rest/v1/` call.

Shared code: `web/components/w5/AdmScreen.tsx` (server), `web/components/w5/AdmForm.tsx` (client write form). Pages: `web/app/[locale]/{rpt/audit, adm/*, sec/settings}/page.tsx`. Registry: `web/lib/w1/pages.ts` (12 entries, module `M15`). Manifest: `web/lib/page-manifest.json` (12 entries set to IMPLEMENTED).

**No migration was needed.** Migrations `0001–0046` are untouched, and no `0047` was created.

## 2. Owner file (DEC-96) items

| Item | Result |
|---|---|
| §1.1 Migration 0046 additions, ratified | Recorded in DEC-96. No code change. |
| §1.2 Restore `scope_note` of QA_OFFICER / admin | **Done.** Seed text is `quality setup` (`supabase/migrations/0006_rbac_seed.sql` line 61). The 5B probe had set it to `revoke and restore probe (SIMULATED-5B)`. Restored through the admin path (revoke, then grant with reason `quality setup`). Evidence: `tests/evidence/w5-5c1/scope_note_restore.json`, `restored: true`. Re-verified after every browser run: `quality setup`. |
| §1.2 Rule for 5C tests that edit PG-ADM-ROLEMATRIX | Applied. `admin-flow.spec.ts` restores the original text verbatim. |
| §1.3 Error codes | `LOCKED_SETTING → 409`, `DERIVED_ROLE_NO_APPROVE_SIGN → 422` are used as shipped. Shown in the UI: `Refused by the server (DERIVED_ROLE_NO_APPROVE_SIGN)`. |
| §1.3 Gaps kept open | `GAP-W5-LOGIN-FAILED-CAPTURE`, `GAP-W5-USER-WRITES`, `GAP-W5-PROD-BACKUP-RPO-RTO`, `GAP-W5-IMPORT-COMMIT`, `GAP-W5-SNAPSHOT-SCOPE`: all still open. |
| §1.3 G-5A-06 line | Added to `docs/REQUIREMENTS_GAP_REGISTER.md`, referencing `GAP-W5-PROD-BACKUP-RPO-RTO` and M21 (Wave 6). |
| §1.3 SIMULATED-5B records kept | Yes. Nothing deleted (DEC-09). |
| §1.3 AT-10 PARTIAL, AT-14 / AT-34 PARTIAL | Kept. See §5. |

## 3. Browser evidence

| Test | Result | File |
|---|---|---|
| Role matrix: 12 screens × 5 personas (SUPER_ADMIN, AUDITOR, QA_OFFICER, LAB_DIRECTOR, ANALYST) × `ar`/`en` = 120 loads | **120/120 PASS**, zero `/rest/v1/` requests, `dir` correct in every load | `role_matrix_5c1.json` |
| Click-through flow (admin writes, AUDITOR checks, CSV, session end) | **PASS** | `admin_flow_5c1.json` |

Flow steps, in order, as recorded:
1. Admin revokes QA_OFFICER / admin (form on PG-ADM-ROLEMATRIX): `Done.`
2. Admin grants QA_OFFICER / admin with `quality setup`: `Done.`
3. Admin grants AUDITOR / approve_sign (DEC-58): `Refused by the server (DERIVED_ROLE_NO_APPROVE_SIGN).`
4. Matrix shows `quality setup`: yes.
5. AUDITOR sees `role_permissions` on PG-ADM-AUDIT: yes.
6. AUDITOR direct `POST /api/v1/wf5/role-matrix` (not via UI): **403**.
7. AUDITOR exports CSV on PG-RPT-AUDIT: file `audit-events-PROVISIONAL.csv`, has `STD-21` and `PROVISIONAL`, 1004 lines.
8. Admin records a sign-in session (`POST /api/v1/wf5/sessions/login`): **201**.
9. Admin ends own session on PG-ADM-LOGINS: **200**.

Playwright configuration: `web/playwright.5c1.config.ts`. Specs: `web/tests/e2e/w5-5c1/role-matrix.spec.ts`, `web/tests/e2e/w5-5c1/admin-flow.spec.ts`, helpers in `web/tests/e2e/w5-5c1/helpers.ts`.

### 3.1 How the role matrix got to 120/120 (honest history)

- **Run 1: 108 of 120 pass, 12 fail.** The page gate allowed LAB_DIRECTOR, AUDITOR and QA_OFFICER on four screens, but the 5B API refuses them, so the screen showed the section-level Forbidden state. Not a UI bug: the page promised access the server denies. Resolved by narrowing the page gates to the API's roles (D-5C1-1). No API change.
- **Run 2 (first run after the gate change): 11 failures, all for QA_OFFICER on screens it should not see.** The QA session was redirected to the sign-in page mid-run, so those screens showed the sign-in heading, not the refusal. The old harness did not re-sign in, so it reported these as failures. The gate change is not what caused them.
- **Run 3 (final): 120/120 PASS, `relogins: []`.** The harness now records every re-sign-in in `relogins`. The session loss is **not explained** (see §6, GAP-5C1-SESSION-FLAKE).

## 4. Release gates (final build)

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 | (run before build) |
| `next build` | exit 0, 12 new routes listed | `/home/user/work/next_build_5c1_final.log` |
| Port 3000 before final build | `next-server` PID 739281 killed by PID, confirmed `0` listeners; restarted afterwards | this report |
| Smoke | **33/33 passed** | `smoke_5c1.log` (run with env from `web/.env.local`, values not printed) |
| DB suites (`tools/run_db_suites.py`) | exit 0, **0 FAIL** in every suite (`station5b` 14/14, `station5a` 45/45, `oq_db_checks` 36 pass, 0 fail) | `run_db_suites_5c1.json` |
| AT-33 `no_exposed_test_functions` | **PASS** | `run_db_suites_5c1.json` |
| AT-09 / DEC-58 `derived_roles_no_approve_sign` | **PASS** (live count = 0) | `run_db_suites_5c1.json` |
| `oq-api` ungated | 69 PASS / 34 SKIPPED / 2 PARTIAL, 0 FAIL | `oq_api_ungated.json` |
| `oq-api` gated (`RUN_MUTATING_OQ=1`) | 89 PASS / 20 SKIPPED / 2 PARTIAL, 0 FAIL | `oq_api_gated.json` |
| `oq-latest` | **not touched** (`--out` to `w5-5c1/`) | timestamp unchanged |
| Secret scan | **0 blocking hits** | `/home/user/work/secret_scan_5c1.raw` (summary only) |
| `service_role` in 5C-1 files | none | grep of `components/w5`, `app/[locale]/{adm,rpt/audit,sec}`, `tests/e2e/w5-5c1` |
| `/rest/v1/` in 5C-1 UI | none | same grep |
| Credential files | `load_tokens.sh` and `web/.env.local` and `.web_env.local` stay mode 600; never printed | `stat` |

Note on smoke: `web/tests/smoke.mjs` reads `SUPABASE_SERVICE_ROLE_KEY` from the environment (it is a test file, not a 5B file, and it is not imported by the app). The rule "no `service_role` outside `wf4.ts`" applies to the application code; the check above covers it.

### 4.1 Vercel build incident (first push, fixed)

- The first push (`f053722`) produced a Vercel preview in **ERROR** (`dpl_59HW8wF79s8uGqCY51grdAts3qpJ`, errorCode `missing_export`). The build's type check stopped on `tests/e2e/w5-5c1/role-matrix.spec.ts(6,80): TS2305: Module './helpers' has no exported member 'login'`.
- Cause: the re-sign-in branch added to the role-matrix spec imported `login` from `helpers.ts`, which did not re-export it. I added that import after the last `tsc` run, so the local check did not see it.
- Fix: `helpers.ts` re-exports `login`. Re-run: `tsc --noEmit` exit 0, and `next build` exit 0 (`next_build_5c1_fix.log`). Port 3000 was freed by PID again before this build. The app code is unchanged by the fix (test helper only), so the earlier browser results still apply to this build.
- The commit that carries this fix is the one that reports the preview state. Vercel is checked again on that SHA (see handoff).

### 4.2 Confirmation and owner decisions (DEC-97)

- Vercel preview for the fixed commit `0513a15`: `dpl_sBJt3tiT2RtqGhmGjpThSN9UhCui` is **READY** (verified 2026-12-27).
- The owner accepted D-5C1-1, D-5C1-2 and D-5C1-3 as implemented. D-5C1-4 (ending other users' sessions) moves to the pre-production auth hardening with GAP-W5-USER-WRITES. D-5C1-5 settings stay read only. D-5C1-6 (sign-in does not record sessions) stays a pre-production blocker. D-5C1-7 is covered by 5B (61/61) and the 5C-1 read matrix (120/120).
- The gates of `0513a15` are accepted. Full gates were re-run at the end of 5C-2.

## 5. AT status after 5C-1

| AT | Status | Why |
|---|---|---|
| AT-10 | **PARTIAL → not closed** | DB part PASS (5A), API part PASS (5B), browser part PASS (this station). Full closure is the unified Wave 5 close, as DEC-96 §2.4 says. |
| AT-13 | Both grant checks PASS (5A). Browser refusal of non-SUPER_ADMIN writes now proven (flow step 6 and matrix) | Close with Wave 5. |
| AT-33 | PASS (DB catalog and derived roles) | |
| AT-14 | PARTIAL (Wave 6 dependency, G-5A-06) | |
| AT-34 | PARTIAL (Wave 6 dependency, G-5A-06) | |

## 6. Deviations and findings for owner decision

Each is a real difference from the owner file or the plan. None was hidden.

| ID | Item | Decision taken in 5C-1 | Owner action |
|---|---|---|---|
| **D-5C1-1** | The 5B API accepts narrower roles than the plan for four screens: PG-ADM-MONITOR (API: SUPER_ADMIN only; plan: + LAB_DIRECTOR, AUDITOR), PG-ADM-FLAGS (API: SUPER_ADMIN only; plan: + QA_OFFICER), PG-ADM-SETTINGS (API: SUPER_ADMIN, AUDITOR; plan: + QA_OFFICER, LAB_DIRECTOR), PG-SEC-SETTINGS (API: SUPER_ADMIN, AUDITOR; plan: + QA_OFFICER). | Page gates narrowed to the API. The UI does not promise what the server refuses. No API change. | Confirm. If LAB_DIRECTOR or QA_OFFICER need these reads, the API must be widened in a later station (5B change). |
| **D-5C1-2** | PG-RPT-AUDIT for QA_OFFICER (plan table) | Removed. The 5B API refuses QA_OFFICER on audit events (AT10-06, 403). | Confirm. |
| **D-5C1-3** | PG-ADM-USERS and PG-ADM-ROLES: owner CSV gives AUDITOR and LAB_DIRECTOR read access; plan §3 gives SUPER_ADMIN only. | SUPER_ADMIN only (plan). | Confirm. Widening needs an API check first. |
| **D-5C1-4** | PG-ADM-LOGINS end-session: owner file mentions `wf_end_user_session` too. | Only the caller's own session is offered. 5B exposes `wf_end_my_session` only. Other users' sessions cannot be ended from the UI. | Owner decision: expose `wf_end_user_session` in a later station, or keep it out. |
| **D-5C1-5** | PG-ADM-SETTINGS and PG-SEC-SETTINGS are read only. | Settings edits go through Change Control (not in 5C-1). | Confirm. |
| **D-5C1-6** | Login events are not recorded on sign-in. No application code calls `POST /api/v1/wf5/sessions/login`. So a normal sign-in creates no `ACTIVE` row in `user_sessions`, and **"End session" returns 409 `SESSION_NOT_ACTIVE`** until a session is recorded. | Not fixed in 5C-1 (wiring sign-in touches the auth path). The test records a session through the API before ending it. | **Owner decision needed.** This is the main finding of 5C-1. Gap: GAP-5C1-SESSION-NOT-RECORDED. |
| **D-5C1-7** | Monitor capture, flag toggle, and backup run are shown only to SUPER_ADMIN, the only role the API accepts for them. Not browser-tested for the write itself (only the role gate and the read). | Tested by the role matrix for reads. Write paths are covered by 5B HTTP tests (61/61). | Accept for 5C-1. Browser write tests can be added in 5C-2 if wanted. |

## 7. Gaps added or updated

- `G-5A-06` added (owner item §1.3).
- `GAP-5C1-SESSION-NOT-RECORDED` (Medium): see D-5C1-6.
- `GAP-5C1-ROLE-NARROW` (Medium): see D-5C1-1, D-5C1-2, D-5C1-3.
- `GAP-5C1-SESSION-FLAKE` (Low): in matrix run 2 the QA session was redirected to sign-in mid-run. The cause is unknown. Not reproduced in run 3. The harness now re-signs in and records it.
- Existing gaps unchanged: `GAP-W5-LOGIN-FAILED-CAPTURE` (open), `GAP-W5-USER-WRITES` (open), `GAP-W5-PROD-BACKUP-RPO-RTO` (open), `GAP-W5-IMPORT-COMMIT` (open), `GAP-W5-SNAPSHOT-SCOPE` (open), `GAP-W5-SESSION-END` (closed in 5B).

## 8. SIMULATED-5C1 inventory (read only, DEC-09: nothing deleted)

Read at the end of the run with `dbq.py` (SELECT only):

| Record | Count | Note |
|---|---|---|
| `user_sessions` with `SIMULATED-5C1` in `client_label` | 2 (both `ENDED`) | One per successful flow run (`sessions/login`, then end). The first flow attempt stopped at the 409 step before recording, so it left none. |
| `export_jobs` with `PG-RPT-AUDIT` and `SIMULATED-5C1` reason | 3 | One CSV export per flow attempt (three attempts: the 409 attempt, the fixed run, the final run). |
| `role_permissions` rows still carrying a `SIMULATED-5C1` probe note | **0** | Probe notes were replaced by the restore. |
| `QA_OFFICER` / `admin` mapping with `quality setup` | **1** | Original text restored. |
| `audit_events` rows | written by the admin writes (role_permissions changes). The `audit_events` table has no free-text payload column to tag, so no tag count. | |

Also present from 5B and kept: `SIMULATED-5B` rows (DEC-09).

## 9. Reproducing

```
cd web && npx next build && npx next start -H 0.0.0.0 -p 3000   # or start_process
node tests/w5-5c1/restore_scope_note.mjs          # restores QA_OFFICER/admin scope_note to "quality setup"
npx playwright test -c playwright.5c1.config.ts e2e/w5-5c1/role-matrix.spec.ts
npx playwright test -c playwright.5c1.config.ts e2e/w5-5c1/admin-flow.spec.ts
```

Run the restore script after the flow if you need the original note back in a test that reads it before a write.

## 10. Stop point

Stopped before **5C-2** (M22 and M23 UI), as DEC-96 §2.4 says. No 5C-2 work has started.
