# Stage Exit Report — Phase 6: Database implementation (Supabase)

Template: docs/STAGE_EXIT_REPORT_TEMPLATE.md · Date: 2026-12-27 · Operator: build agent, under owner instruction (DEC-30). Revision 2 (this turn) supersedes the earlier Conditional Pass in commit `e5cf480`.

1. **Phase / stage:** Roadmap Phase 6 — PostgreSQL schema, constraints, triggers, RLS, storage policy, migrations, seed, RBAC seed, integrity tests (B2 data layer).
2. **Date & operator:** 2026-12-27; agent. Owner approvals: DEC-28 (ADR ratification), DEC-29 (C-06 / C-07 entities), DEC-30 (start Phase 6). This turn's owner instructions: (1) accept column types as the basis; (2) choose one custody table for C-11; (3) postpone backup run; (4) enter the roles and RBAC matrix; (6) run the tests that can be run; (7) approve roles and RBAC matrix and move to Phase 7.
3. **Scope delivered:**
   - 96 tables (52 MBS core, 33 Readiness extension, 6 approved training/ELN tables, 5 grouped-row splits).
   - **125 foreign keys** (regenerated; 0 unresolved uuid columns). Earlier figure 109 is superseded.
   - Indexes and triggers from the e5cf480 build (370 and 102) were not re-counted after the rebuild.
   - Optimistic locking (`version`) on every table; append-only protection on audit, custody, policy and sync audit tables.
   - Deny-by-default access: RLS enabled on every public table; anon and authenticated have no grants.
   - **C-11 resolved (DEC-31, pending owner confirmation):** `custody_events` is canonical. `chain_of_custody_events` is a view over it (`security_invoker`). Migration 0005.
   - **RBAC seeded (migration 0006):** 13 roles, 9 permission actions, 60 role-permission grants with scope notes. Matrix in `docs/RBAC_MATRIX.md`. Five roles are derived from role descriptions and need lab confirmation.
   - Private storage bucket `sbdma-files`.
   - Synthetic Demo seed (DEMO / SIMULATED labels only). Three Demo sign-in accounts linked to seeded users and roles (see item 6).
   - Integrity test suite: **23 checks** (`tests/db/integrity_tests.sql`).
4. **Files created / modified (this turn, uncommitted until the commit noted in item 14):**
   - supabase/migrations/0001_core_and_extension_schema.sql (regenerated; replaces the e5cf480 version, which had a defect: grouped rows dropped the first FK column, so `role_permissions` had no `role_id`).
   - supabase/migrations/0005_custody_c11_and_rbac_schema.sql (new).
   - supabase/migrations/0006_rbac_seed.sql (new).
   - tools/gen_schema.py (fixed), tools/rebuild_db.sh (new), tools/seed_demo_auth.py (new, Demo accounts; passwords written outside the repo).
   - tests/db/integrity_tests.sql (22 → 23 checks); tests/db/RESULTS_2026-12-27.txt (overwritten by the 23/23 run).
   - docs/RBAC_MATRIX.md (new); docs/PROJECT_DECISIONS.md (DEC-31, DEC-32 added, both pending owner confirmation).
   - web/ (Phase 7 foundation, see item 7).
   - Project: Supabase `SBDMA-LIMS` (ref fuibcbzujdhrbwrnkzxu). Project `Lab-Calibration` was not touched.
5. **Database changes & migrations:** Migrations 0001–0006 applied in order via `tools/rebuild_db.sh`. The `public` schema was dropped and recreated once in this turn (destructive, synthetic Demo data only, before any real use). Migration rows `202612270000` 01–06 recorded. Rollback: the DDL part of 0005 was tested in a transaction. Inside a DO block, the table was replaced by a view, and the transaction was aborted. The object reverted to a view (`relkind = v`). Full migration rollback for 0001–0006 was NOT tested.
6. **Security changes and access:**
   - RLS enabled on all 96 tables. No table policies yet (deny by default for anon and authenticated).
   - Table privileges revoked from anon and authenticated (T-DB-09).
   - Append-only triggers on audit_events, chain_of_custody_events (now a view; the base is custody_events), custody_events, custody_acknowledgements, ai_policy_events, sync_audit_events.
   - Private storage bucket; no storage policy granted.
   - users.auth_user_id links to Supabase Auth (ADR-003). Demo accounts: demo.admin (SUPER_ADMIN), demo.analyst (ANALYST), demo.qa (QA_OFFICER). Credentials are in `/home/user/work/demo_credentials.txt` (mode 600, outside the repo). They are not recorded in the repo. They must be rotated before any shared use.
   - Service-role key is stored outside the repo in `/home/user/work/supabase_keys.env` (mode 600). It is used by server code only, after session and permission checks in the web app.
7. **API / integration changes:** Phase 7 foundation in `web/` (Next.js 15.5.31, React 19.1.10, Supabase SSR 0.12.7). Login, session middleware, Arabic-default RTL and English LTR, dashboard, samples list (read-only), RBAC matrix screen (admin only). Production build passes. Type check passes. Smoke tests 10/10 PASS (`web/tests/smoke.mjs`). Not yet deployed.
8. **Tests executed:**
   Command: `python3 tools/sb_query.py tests/db/integrity_tests.sql`. Evidence: `tests/db/RESULTS_2026-12-27.txt`. Latest run: **23 / 23 PASS** on the rebuilt database.
   - T-DB-01..13 (incl. T-DB-05b delete block; T-DB-13 custody view check).
   - T-RBAC-01..06 (existing) and **T-RBAC-07** (new: every approve_sign grant is delegation-scoped).
   - T-RBAC-03 was **changed in this turn** (DEC-32, agent decision, pending owner confirmation). The earlier version failed for LAB_DIRECTOR and QA_OFFICER, which hold admin and a delegated approval right. The test now checks what MBS §10 requires: no admin + unconditional approval combination. The seed was not changed.
   - T-APP-01..10 (web app smoke, `web/tests/smoke.mjs`): 10 / 10 PASS. Covers Arabic and English rendering, session protection, super admin and analyst access, and service key not present in served HTML.
   - Not executed: restore test (AT-14); full migration rollback test; RLS policy tests (RBAC-based policies are Phase 7 work and are not yet written); AT-34 portability PoC; performance test (NFR-01); accessibility test.
   - Earlier 13/13 result is superseded (git history at e5cf480).
9. **Evidence:** tests/db/RESULTS_2026-12-27.txt; supabase_migrations.schema_migrations rows; generator tools/gen_schema.py; docs/RBAC_MATRIX.md; web/tests/last-smoke.json.
10. **Known limitations (honest list):**
    - **Column types were generated from the key-field text** in the source, not hand-written per column. **Owner accepted these types as the basis (this turn). The column-by-column review is still OPEN and is a condition for Gate B.**
    - **Status and enum columns are free text.** No CHECK lists yet.
    - Polymorphic or external references are `text`, not foreign keys (record_id, scope_id, entity_id, resource_id, control_lot_id, protocol_id, condition_id, test_case_id, skill_id, source_version_id).
    - **C-11 custody choice (DEC-31) is an agent decision.** Owner has to confirm it.
    - **Role names are agent-drafted.** Not verified against MBS table 26. Five derived roles (AUDITOR, INSTRUMENT_OFFICER, INVENTORY_OFFICER, TRAINING_COORDINATOR, AI_SERVICE) need lab confirmation.
    - **Permissions are not yet enforced by RLS.** The web app enforces them in server code using the service-role client. This is an interim design. RBAC RLS policies are the next Phase 7 item.
    - Delegation records (who, scope, expiry) are not modelled as data yet.
    - Seed data is minimal (one organization, one site, two departments, one product, one batch, one request, one sample, three users). It is for tests and the demo flow, not a full dataset.
    - Migrations were applied through the Supabase management API, not the Supabase CLI. The migration history table was filled in manually.
    - **Supabase plan tier is NOT verified.** The organization endpoint returns 403 with the current token; `/billing` returns 404; the add-ons endpoint returns no paid add-ons. The owner says Free (DEC-19). Do not record the plan as verified.
    - Node 20 is used by the build. The Supabase client warns that Node 20 is deprecated.
    - **No backup taken.** Owner postponed the `tools/backup_export.sh` success-path run (DEC-23). Backup and restore are NOT verified (NFR-12, AT-14).
    - Free plan has no automated backups and pauses after inactivity (C-17). No availability, RPO or RTO claim is made (DEC-19, DEC-24).
11. **Defects:** None open in the database schema. Open items: column-type review; status CHECK lists; C-11 confirmation; T-RBAC-03 rule confirmation (DEC-32).
12. **Requirement status:**
    - FR-047, NFR-12 (backup), AT-14: still SPECIFIED. Not tested.
    - NFR-11 (portability): plain PostgreSQL features; Supabase-specific pieces are the auth link and the storage bucket.
    - Data-model requirements (entities, keys, constraints): IMPLEMENTED; TESTED for 23 checks.
    - RBAC (MBS §10 minimum matrix): SEEDED; matrix checks TESTED (T-RBAC-01..07); role names not verified.
13. **Quality gates (MBS §13):**
    - A Coverage: PASS.
    - B Architecture / data model: PASS with conditions. Conditions: (a) column-by-column type review (open); (b) C-11 owner confirmation (open); (c) role-name verification against MBS table 26 (open).
    - C Functional detail: PARTIAL (screens in Phase 7 are in progress).
    - D Verification: PARTIAL. 23/23 DB checks and 10/10 web smoke checks pass; restore, rollback, RLS-policy and app-level tests not executed.
    - E Build authorization: **PENDING.** MBS §20 sign-offs from operations, QA, IT and security have NOT been given. Owner approval for Phase 6 and Phase 7 start is not a substitute for those sign-offs.
14. **Git checkpoint:** commit containing this revision, migrations 0001 (fixed), 0005, 0006, tests, tools, docs/RBAC_MATRIX.md, DEC-31/32, and web/. Previous: `e5cf480`. The commit hash is recorded in the execution log after the push.
15. **Deployment state:** No deployment of the web app. Production branch change deferred to end of project (DEC-27). Build-skip rule for `main` still active. Auto-production on push is disabled by the interim control.
16. **Decision: CONDITIONAL PASS (revised).** The schema is implemented, the RBAC seed is applied, and the integrity and web smoke tests pass. Conditions: (1) column-type review; (2) owner confirmation of C-11 (DEC-31); (3) owner confirmation of the T-RBAC-03 rule (DEC-32) and of the five derived roles; (4) MBS §20 sign-offs before any build authorization.
17. **Next-phase prerequisites and owner items:**
    - Owner: confirm DEC-31 (C-11) and DEC-32 (T-RBAC-03 rule).
    - Owner or lab: confirm the five derived roles and the role names against MBS table 26.
    - Owner: run the weekly backup export once (DEC-23, `tools/backup_export.sh`) when convenient.
    - Owner: approve Phase 7 completion. Phase 7 is in progress, not finished: RBAC RLS policies, the remaining screens, and the app-level tests are still open.
    - Sign-offs (operations, QA, IT, security) for gate E: not given; not recorded as given.

---
**Revision 3 (2026-12-27, after owner approvals):**
- DEC-31 (C-11 custody) and DEC-32 (T-RBAC-03 rule) are confirmed by the owner.
- DEC-33: column-type review plan approved by the owner. Plan: `docs/architecture/COLUMN_REVIEW_PLAN.md`. Execution is open. Priority findings: `test_results.value` is text (F1), `relevance_score` is text (F2), 29 free-text status columns (F4). Condition (1) stays OPEN until the plan is executed.
- Migration 0007 adds SELECT-only RLS policies (see PHASE_7_EXIT_REPORT). Tests T-DB-09 and T-SEC-01 were updated to match the new design; integrity suite is 23/23 PASS; RLS suite 11/11 PASS.
- Role names are checked against MBS §15.3 (13 of 13 match). Lab confirmation of the derived-role permission rows is still OPEN (DEC-36).

**Revision 4 (2026-12-27):** migration 0008 (F1) applied: `test_results.value` split into `value_numeric` and `value_text`; integrity 26/26; migration 0009 read policies for the B2 modules; RLS suite 14/14. Lab confirmation of DEC-36 remains OPEN. Conditions (1) and (2) of this report stay as stated, with F1 structure done and F2..F8 open.

**Revision 5 (2026-12-27):** column review status after F2 to F8 (see `docs/architecture/COLUMN_REVIEW_PLAN.md`):
- F2 done (0010). F3 structure done (0011, DEC-42; values are demo proposals). F4 partial (0012, DEC-43; `samples.status` = MBS §15.4). F5 classified, no CHECK (DEC-44, owner approved). F6 classified; accepted limitations approved by owner (DEC-45). F7 partial (0013, DEC-46; 9 numeric columns await lab). F8 applied (0013, DEC-47; owner approved approach; unit list awaits lab).
- Integrity suite 31/31 PASS (T-DB-01..21 series, T-RBAC, T-SEC). RLS suite 14/14 PASS.
- Lab confirmation of DEC-36 and all lab-dependent column values remain OPEN. Nothing here is recorded as a lab answer.
- Migrations 0011 to 0013 are applied to the Demo database; the repo chain is 0001 to 0013.
