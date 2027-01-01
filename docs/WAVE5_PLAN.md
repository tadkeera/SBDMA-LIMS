# Wave 5 plan (M15, M22, M23, M24) · Station 5A-0 (planning only)

Status: **APPROVED by owner under DEC-94. Station 5A closed (DB layer, migrations 0044 and 0045). Station 5B not started.** Report: `docs/WAVE5_5A_REPORT.md`.
Branch: `staging/wave-5` from `origin/main` at `bde3718` (owner PR #3, which brings the full Wave 4 final close including DEC-92; see DEC-93 for the correction of the earlier `13871b2` merge). Decision record: DEC-93.
Sources: `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`, DEC-64, `docs/validation/OQ_AT01_34_MASTER.csv`, `docs/REQUIREMENTS_GAP_REGISTER.md`, `web/lib/page-manifest.json`, read-only DB inspection (`tests/evidence/w5-5a0/db_readonly_inspection.json`).

## 1. Scope (21 screens, DEC-64 W5)

Page count check: the CSV has 173 rows. The manifest lists 148 `SPECIFIED (ID only)` rows and 25 implemented rows. All 21 Wave 5 screens are `SPECIFIED (ID only)`.

| Module | Count | Page ID (route) | Roles (owner CSV, short) |
|---|---|---|---|
| M15 Admin and security | 12 | PG-RPT-AUDIT (/rpt/audit) | AUDITOR, SUPER_ADMIN, QA_OFFICER |
| | | PG-ADM-USERS (/adm/users) | SUPER_ADMIN |
| | | PG-ADM-ROLES (/adm/roles) | SUPER_ADMIN |
| | | PG-ADM-PERM (/adm/perm) | SUPER_ADMIN, AUDITOR, QA_OFFICER (reference) |
| | | PG-ADM-ROLEMATRIX (/adm/rolematrix) | SUPER_ADMIN |
| | | PG-ADM-AUDIT (/adm/audit) | SUPER_ADMIN, AUDITOR |
| | | PG-ADM-LOGINS (/adm/logins) | SUPER_ADMIN, AUDITOR |
| | | PG-ADM-BACKUP (/adm/backup) | SUPER_ADMIN |
| | | PG-ADM-MONITOR (/adm/monitor) | SUPER_ADMIN, LAB_DIRECTOR, AUDITOR |
| | | PG-ADM-FLAGS (/adm/flags) | SUPER_ADMIN, QA_OFFICER (approval) |
| | | PG-ADM-SETTINGS (/adm/settings) | SUPER_ADMIN, QA_OFFICER |
| | | PG-SEC-SETTINGS (/sec/settings) | SUPER_ADMIN, QA_OFFICER |
| M22 Documents | 4 | PG-DOC-CONTROL (/doc/control) | QA_OFFICER (full), DEPT_MANAGER |
| | | PG-DOC-LIBRARY (/doc/library) | all roles with view |
| | | PG-DOC-REVIEW (/doc/review) | TECH_REVIEWER, DEPT_MANAGER, QA_OFFICER, AUTH_APPROVER |
| | | PG-DOC-TRAINING (/doc/training) | QA_OFFICER, TRAINING_COORDINATOR |
| M23 Notifications and workflow | 2 | PG-ADM-WORKFLOW (/adm/workflow) | SUPER_ADMIN, QA_OFFICER |
| | | PG-NOTIF-INBOX (/notif/inbox) | every authenticated user (own items only) |
| M24 Sites, departments, import | 3 | PG-ADM-DEPTS (/adm/depts) | SUPER_ADMIN (LAB_DIRECTOR read) |
| | | PG-ADM-SITES (/adm/sites) | SUPER_ADMIN (LAB_DIRECTOR, QA_OFFICER read) |
| | | PG-ADM-IMPORT (/adm/import) | SUPER_ADMIN (run), QA_OFFICER (review) |

Cumulative after Wave 5: 119 (W1–W4, DEC-64) + 21 = **140 of 173**. Remaining after Wave 5: **33** = W6 (M17–M21; includes PG-VAL-* M21 pages). Role lists are the owner CSV text. The exact per-role matrix is a 5B deliverable and must match `RBAC_MATRIX.md` and DEC-58.

## 2. Acceptance targets

| AT | Target in Wave 5 | Basis | Notes |
|---|---|---|---|
| AT-10 | **PARTIAL → PASS** | M15 PG-ADM-AUDIT and PG-RPT-AUDIT | Needs the read path decided in §6.1. The result lock and amendment are already proven (Wave 4). |
| AT-13 | PASS (target) | Server-side access control on M15 (PG-ADM-USERS, ROLEMATRIX, SEC-SETTINGS, all protected routes) | DB grant rules from DEC-67 apply. |
| AT-33 | PASS (target) | RBAC matrix and separation of duties on the server (PG-ADM-PERM, ROLEMATRIX, all write endpoints) | DEC-32, DEC-35, DEC-58. |
| AT-14 | **target with limits** | Backup and restore (PG-ADM-BACKUP) | Free plan: DEC-19 and DEC-23 apply. No automated backups (C-17). RPO 15 min and RTO 4 h (DEC-61) are targets and are not claimed. Proof scope is limited to weekly self-export plus a local restore test. Depends on the decision in §6.3. |
| AT-34 | target with dependency | Portability and restore on a local environment (PG-ADM-BACKUP, PG-ADM-IMPORT, PG-VAL-OQ) | PG-VAL-OQ is an M21 (W6) page. Depends on the decision in §6.4. |

Limits that apply to every station: free plans only (DEC-19). No paid features, no availability, backup or RPO/RTO claims (DEC-23, DEC-61). No production deployment (DEC-18, DEC-27). `QA_SignOff` stays empty (DEC-49). The six pre-production guardrails stay open. `require_mfa_aal2 = false` in the demo. Records are never hard-deleted (DEC-09). Audit events are append-only (DEC-14).

## 3. Stations

| Station | Content | Gate to pass |
|---|---|---|
| **5A-0** (this) | Plan, read-only schema inspection, gap note. No code, no migrations. | Owner approves §6 pre-decisions. |
| **5A** | Migrations from **0044** (cumulative, one file per concern). Tables for M22 documents, M23 workflow config, M24 sites, import batches and backup/restore records as decided. Grants and RLS: SELECT only for `authenticated` on new tables, no anon grants, no write grants (DEC-67). Policies for the AUDITOR read path per §6.1. SQL suite for AT-10, AT-13, AT-33, AT-14 DB side. | Suite passes. Smoke passes. |
| **5B** | API layer `/api/v1/wf5/` (read and write routes, server-side role checks, correlation IDs). HTTP suite for every new route. No UI yet. | HTTP suite passes for allowed and forbidden roles. |
| **5C-1** | UI: M15 admin and security, 12 screens, split into two sub-stations if needed. Browser tests with zero `/rest/v1/` requests. | Browser role matrix passes. |
| **5C-2** | UI: M22 (4), M23 (2). | Browser role matrix passes. |
| **5C-3** | UI: M24 (3), import and export. Local restore test for AT-34 if §6.4 accepts it. | Browser tests pass. Restore evidence recorded. |
| **Wave 5 close** | Unified close report, gap register, handoff, DEC-94 or later. Same close pattern as Wave 4. Push to `staging/wave-5` only. Merge to `main` only after owner approval. | Owner approval. |

Each station: gates (typecheck, build, smoke, secret scan, DB and HTTP suites), evidence under `tests/evidence/w5-<station>/`, report and handoff. Smoke 33/33 note: the original runner is not in the workspace (see WAVE4_CLOSE_REPORT addendum). The Wave 5 station must either restore that runner or write a new smoke that covers the same checks.

## 4. Stop conditions

- Any need to change the `Ignored Build Step`, the production branch, or Vercel settings: stop and ask.
- Any grant to `anon`, any write grant to `authenticated` on a Wave 5 table, or any hard delete: stop.
- Any AT marked PASS without the evidence listed above: not allowed.

## 5. Open gaps related to Wave 5

- `GAP-W4-AT10-M15` (Medium): AT-10 waits for M15 pages. This wave closes it.
- `GAP-W4-DELEGATION-MODEL` (High): LAB_DIRECTOR and delegated approvers cannot approve. Owner decision in §6.2.
- `GAP-3C1-AUTH-DELEGATION` (Medium): delegation not modelled. Same decision.
- `C-17` (free-plan backup conflict): see AT-14 above.
- `GAP-13` (portability proof, AT-34): PoC not executed. See §6.4.
- `GAP-W4-AMEND-REREVIEW` (Low): owner to confirm behaviour. Not a Wave 5 blocker unless M15 changes it.

## 6. Owner decisions (resolved by DEC-94, Station 5A closed)

1. **Audit and RBAC read access (conflict).** DEC-35 (owner confirmed) says the audit trail, the system tables (users of others, roles, permissions, role_permissions) and the RBAC screen are **SUPER_ADMIN only** (migration 0009). The owner CSV gives AUDITOR (and for PG-ADM-PERM also QA_OFFICER) read access to PG-ADM-AUDIT, PG-ADM-LOGINS, PG-ADM-PERM, PG-RPT-AUDIT. AT-10 needs the AUDITOR read path. Options: (a) keep DEC-35 and narrow the CSV pages to SUPER_ADMIN (requires a registry change); (b) add a scoped AUDITOR read policy, for example read-only views of audit events, and record it as a new decision that amends DEC-35; (c) something else. Recommendation: (b), limited to audit read, with no change to the system tables.
2. **GAP-W4-DELEGATION-MODEL in Wave 5?** Yes (design a delegation table and RPC in 5A) or no (keep deferred, AT-09 stays scoped).
3. **AT-14 scope on the free plan.** Accept "weekly self-export plus local restore test" as the AT-14 proof scope (keeping DEC-19, DEC-23, DEC-61 limits), or keep AT-14 PARTIAL.
4. **AT-34 and M21 pages.** AT-34 references PG-VAL-OQ and PG-VAL-EVIDENCE (M21, Wave 6). Options: (a) close AT-34 in Wave 5 using a local restore test without those pages, or (b) defer AT-34 to Wave 6.
5. **New table list.** Approve the list of new tables for 5A (for example backup run records, feature flags, document versions and reviews, import jobs), or give a different list. No table is created before approval.

## 7. Not in this plan

No application code, no migration, no production deployment, no change to `Ignored Build Step`, no merge to `main`. Wave 5 is not started until the owner approves this plan and the §6 decisions.


## 8. Status
Station 5A closed under DEC-94. Report: `docs/WAVE5_5A_REPORT.md`. Next: station 5B, blocked until owner approval of the 5A report.
