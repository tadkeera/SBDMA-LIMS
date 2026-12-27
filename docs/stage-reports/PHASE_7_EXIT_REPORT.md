# Stage Exit Report — Phase 7: Application foundation (web, auth, RBAC policies, B1/B2 read screens)

**Revision 2 (2026-12-27).** Supersedes the first version. Owner decisions in this revision: DEC-35 confirmed, DEC-36 arrangement approved, DEC-37 (remaining B1/B2 modules stay in Phase 7 and are completed there), DEC-38 (F1 first).

Template: docs/STAGE_EXIT_REPORT_TEMPLATE.md · Date: 2026-12-27 · Operator: build agent, under owner instruction.

1. **Phase / stage:** Roadmap Phase 7 as scoped in DEC-34 and extended by DEC-37: application foundation in `web/`, sign-in, session, RTL/LTR, RBAC read policies in the database, app tests, and structure routes for every Page ID in the Page Inventory (MBS build gates B1 and B2, partly).
2. **Date & operator:** 2026-12-27; agent. Owner instructions this turn: approve DEC-31, DEC-32, the column-type review plan (DEC-33); decide whether Phase 7 continues (agent decided yes, DEC-34); finish the rest of Phase 7.
3. **Scope delivered:**
   - **Database (migration 0007, DEC-34/35):** SELECT-only policies for the authenticated role on 8 tables. Helpers `has_perm`, `has_role`, `current_app_user_id`, `my_roles`, `my_permissions` (SECURITY DEFINER). Writes stay denied by default.
   - **Web app (`web/`):** Next.js 15.5.31, React 19.1.10, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.121.0.
     - Sign-in and sign-out with Supabase Auth; middleware refreshes the session and protects `/dashboard`.
     - Arabic default (RTL), English switch (LTR); demo banner on every page.
     - Dashboard (sample, request and product counts); samples list (read-only); RBAC matrix (Super Administrator only).
     - Page index: all 173 Page IDs from `docs/PAGE_INVENTORY.md` (`web/lib/page-manifest.json`). Each has a detail route showing it as structure only.
     - **Service-role key is no longer used by the web app.** All reads go through the signed-in user's client, so RLS applies (T-APP-17).
   - **Revision 2 additions:**
     - Migration 0009: SELECT-only policies for documents, workflows (definitions, instances, tasks), deviations, quality events, CAPA, instruments, test runs, certificates, test results, audit trail (Super Administrator), notifications (recipient or Super Administrator).
     - Migration 0008 (column review F1): `test_results.value` split into `value_numeric` and `value_text`, with CHECK that exactly one is set. Guard: refuses to run if rows exist (none exist).
     - Read-only module screens `/dashboard/m/<module>` for audit trail, notifications, documents, workflows, quality events, instruments, certificates (one generic screen driven by `web/lib/modules.ts`).
     - Role workspace on the dashboard: one count per module the user may open. Counts go through RLS.
     - System settings page (Super Administrator): read-only operating information (version, data mode, sign-in, service key not used, RLS, MFA not enabled).
   - **Tests:** RLS tests T-RLS-01..11 (`tests/db/rls_tests.sql`), 11/11 PASS. Web smoke T-APP-01..17 (`web/tests/smoke.mjs`), 17/17 PASS. Integrity suite T-DB/T-RBAC/T-SEC, 23/23 PASS.
4. **Files created / modified:**
   - supabase/migrations/0007_rls_read_policies.sql (new)
   - tests/db/rls_tests.sql, tests/db/RLS_RESULTS_2026-12-27.txt (new); tests/db/integrity_tests.sql (T-DB-09 and T-SEC-01 updated, see item 8); tests/db/RESULTS_2026-12-27.txt
   - web/: package.json, tsconfig.json, next.config.mjs, middleware.ts, lib/*, app/* (login, dashboard, samples, rbac, pages, pages/[id]), components/LangSwitch.tsx, tests/smoke.mjs, tests/last-smoke.json, lib/page-manifest.json. `lib/supabase/admin.ts` deleted.
   - docs/RBAC_MATRIX.md (role names verified; access decisions added); docs/architecture/COLUMN_REVIEW_PLAN.md (new); docs/PROJECT_DECISIONS.md (DEC-31..36).
5. **Database changes & migrations:** 0007 applied to the live Demo database and recorded in `supabase_migrations.schema_migrations` (version 202612270007). Rollback: `drop policy` on the 8 policies, `revoke select` on the 8 tables, `drop function` on the 5 helpers. Not run as a test.
6. **Security:**
   - anon: no table privileges (T-DB-09, T-RLS-01).
   - authenticated without a session: 0 rows (T-RLS-02, T-SEC-01).
   - analyst: samples and own profile only; cannot read the role matrix (T-RLS-03..05).
   - QA officer: no roles, own profile only (T-RLS-06..07).
   - Super Administrator: 13 roles and all profiles (T-RLS-08..09).
   - No write grant for authenticated (T-RLS-10).
   - Session helpers return only the caller's own codes (T-RLS-11).
   - Server-side permission checks are kept as a second layer (defence in depth).
7. **API / integration:** Supabase Auth password sign-in is in use. No custom API routes. No deployment yet.
8. **Tests executed:**
   - Integrity: 23/23 PASS (`tests/db/RESULTS_2026-12-27.txt`).
   - RLS: 11/11 PASS (`tests/db/RLS_RESULTS_2026-12-27.txt`).
   - Web smoke: 17/17 PASS (`web/tests/last-smoke.json`). Build passes. Type check passes.
   - **Revision 2 test change (disclosed):** T-DB-09 allow-list widened from 8 to 21 tables to match migration 0009 (the same policy design as revision 1).
   - **Test changes in revision 1 (disclosed):** T-DB-09 changed from "no table grants" to "anon has none; authenticated has SELECT only on the 8-table allow-list". T-SEC-01 changed from "authenticated is denied" to "authenticated without a session reads 0 rows". Both changes follow the migration 0007 design. The new T-RLS tests cover the same ground at row level.
   - Not executed: restore test (AT-14); full migration rollback test; accessibility test; performance test (NFR-01); AT-34 portability PoC; write-policy tests (no write policies yet); scope-filter tests (no scope enforcement yet).
9. **Evidence:** tests/db/RESULTS_2026-12-27.txt; tests/db/RLS_RESULTS_2026-12-27.txt; web/tests/last-smoke.json; docs/RBAC_MATRIX.md; docs/architecture/COLUMN_REVIEW_PLAN.md.
10. **Known limitations (honest list, revision 2):**
    - **GAP-10 (atomic per-page specification) is NOT closed.** Readiness §4 requires fields, validations and states for each Page ID. The sources do not contain these for most of the 173 pages, and the lab must supply them. The Demo has a structure route for every Page ID, not the specification. This is the one B1 item I could not complete from the available sources.
    - **Role dashboards are a single workspace with counts,** not separate layouts per role. A role-specific layout needs the page specifications above.
    - **Module screens are read-only.** No create, edit, approve or workflow actions. Those are write flows; DEC-37 kept write screens out of Phase 7 scope.
    - **System settings:** no settings table exists in the approved data dictionary, so the settings page is a read-only information page. Editable settings need an approved entity first.
    - **Workflow engine:** the workflow tables are listed read-only. No transitions run from the screen.
    - Earlier items (revision 1):
    - **Build gate B1 is partly met.** All 173 Page IDs are reachable (T-APP-12), but each is structure only. The atomic per-page specification (fields, validation, states, roles per page) is not written. **GAP-10 stays OPEN.**
    - **Design system is minimal.** Plain CSS, no component library, no full accessibility audit (GAP-12 stays OPEN).
    - **Build gate B2 is partly met.** RBAC read policies and permission tests exist. Settings, audit screens, workflow engine, documents, and notifications are not built. Whether these belong to Phase 7 or to a later phase is an **owner decision (not yet taken)**.
    - No write policies. No scope enforcement (by department, site or delegation). The read screens do not change data.
    - The admin permission for DEPT_MANAGER, LAB_DIRECTOR and QA_OFFICER is in the matrix, but the RBAC screen and system tables are Super Administrator only (DEC-35, pending owner confirmation).
    - Demo passwords are in `/home/user/work/demo_credentials.txt`, outside the repo. Rotate before shared use.
    - Node 20 is used. The Supabase client warns that Node 20 is deprecated.
    - Preview server on port 3000 is the Demo app, with synthetic data only.
    - Supabase plan tier is still not verified via the API (owner says Free).
11. **Defects:** None open in the code. Defect found and fixed in this phase: the first RBAC screen check used a string count that gave a false failure (test logic, not app logic). The app logic was correct.
12. **Requirement status:**
    - FR-045 (users, roles, permissions): PARTIAL. Read side only; no admin screens to change roles.
    - NFR-04 (security, MFA): PARTIAL. Sign-in is live; MFA is not enabled (DEC-26 cancelled; DEC-16 rule stands).
    - STD-08 (UI/UX, RTL/LTR): PARTIAL. RTL/LTR switch works; no UI test suite beyond smoke tests.
    - GAP-10 (atomic page inventory): OPEN.
    - AT-14 (restore): NOT TESTED.
13. **Quality gates (MBS §13):**
    - A Coverage: PASS for the Phase 7 scope in DEC-34.
    - B Architecture: PASS (no change to the approved architecture; service-role key removed from the app).
    - C Functional detail: PARTIAL (page specifications pending).
    - D Verification: PARTIAL. 23 integrity, 11 RLS, 17 smoke tests pass; accessibility, performance, restore and write-policy tests not executed.
    - E Build authorization: **PENDING.** MBS §20 sign-offs from operations, QA, IT and security have NOT been given.
14. **Git checkpoint:** commit after this report, see the execution log section 10i. Previous: `5debe90`.
15. **Deployment state:** Not deployed. Production branch change deferred (DEC-27). Build-skip rule active. Pushes to `main` create production deployments that are cancelled by the interim control.
16. **Decision: CONDITIONAL PASS (revision 2), conditions accepted by owner (DEC-39, 2026-12-27).** Owner also decided that the owner writes the per-page specifications (DEC-40; template `docs/PAGE_SPEC_TEMPLATE.csv`).
    Original decision text: Phase 7 scope in DEC-34 and DEC-37 is built, except for the items in item 10. Conditions: (1) GAP-10 per-page specifications, from the lab or owner, before B1 can pass; (2) role-specific dashboards after (1); (3) read-only status of module screens is accepted for the Demo, or write flows are added in a further decision; (4) MBS §20 sign-offs before any build authorization or deployment. The agent does not record the owner's Phase 7 approval.
17. **Next steps and owner items:**
    - Owner: send `docs/LAB_REVIEW_REQUEST.md` to the lab (DEC-36). Lab confirmation is not yet given.
    - Owner or lab: per-page specifications for GAP-10 (fields, validations, states, roles per page). Without them, B1 cannot pass.
    - Owner: approve or reject the Phase 7 conditional pass.
    - Column review: F2 to F8 next, after the lab answers in `docs/LAB_REVIEW_REQUEST.md` (B and C sections).
    - Sign-offs (operations, QA, IT, security) for gate E: not given.

**Revision 3 (2026-12-27):** owner accepted the conditions (DEC-39). Per-page specifications are owned by the owner (DEC-40). Lab review: agent proposals written, lab confirmation still OPEN (DEC-36). Column review F2 done (migration 0010, tests T-DB-17..18; integrity 28/28).

**Revision 4 (2026-12-27):** added the lab review page `/dashboard/lab-review` (10 items, all "Pending lab"; no lab answers recorded). Smoke suite 25/25 (T-APP-25 added). Database changes since revision 3 (0011 to 0013) are described in PHASE_6_EXIT_REPORT revision 5. Formal Phase 7 approval remains the owner's decision.

**Revision 5 (2026-12-27):** the owner personally approved Phase 7 formal exit as Conditional Pass (DEC-48), under the conditions in DEC-39. Gate B1 still does not pass until GAP-10 (owner-written page specifications, DEC-40) is complete. Lab review request: not sent yet (DEC-49). No lab or sign-off is recorded as given.
