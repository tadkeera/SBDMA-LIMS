# RBAC Matrix (Demo)

**Status:** seeded in the Supabase Demo database by migration `0006_rbac_seed.sql` and `0005` (scope column). Synthetic Demo scope only (DEC-07).  
**Owner approval:** the owner approved the minimum RBAC matrix and the role list (DEC-16 and the 2026-12-27 instruction). The 8 roles in §10 are the approved baseline.  
**Role names (checked 2026-12-27):** all 13 English names match MBS §15.3 exactly. 11 Arabic roles are in the Arabic role table (docx table 27 in 1-based order; cited as table 26 in earlier notes). Mapping is in §2. Two roles (Training Coordinator, AI Assistant) have no Arabic name in that table.  
**Lab confirmation:** still OPEN for the permission rows of the derived roles (DEC-36). Request prepared: docs/LAB_REVIEW_REQUEST.md. The agent cannot confirm them.  
**Sign-offs:** no Operations, QA, IT or Security sign-off is recorded here (MBS §20, gate E pending).

## 1. Rules

- No technical approval right by default for a manager or system administrator (MBS §10, separation of duties).
- An approval right for a Laboratory Director, QA Officer, Technical Reviewer or Authorized Approver exists only under a separate, scoped delegation.
- The Super Administrator has no `approve_sign` right.
- The AI assistant is view-only and cannot approve or write critical data (DEC-11).
- `approve_sign` is stored with scope `delegated only`. Every grant of it carries a note that mentions delegation. Tests T-RBAC-03 and T-RBAC-07 check this.

## 2. Roles (13)

| # | Code | Name (draft) | Source |
|---|---|---|---|
| 1 | `RECEPTION_OFFICER` | Sample Reception Officer | MBS §10 approved minimum matrix |
| 2 | `DEPT_MANAGER` | Department Manager | MBS §10 approved minimum matrix |
| 3 | `ANALYST` | Laboratory Analyst | MBS §10 approved minimum matrix |
| 4 | `TECH_REVIEWER` | Technical Reviewer | MBS §10 approved minimum matrix |
| 5 | `QA_OFFICER` | QA Officer | MBS §10 approved minimum matrix |
| 6 | `AUTH_APPROVER` | Authorized Approver | MBS §10 approved minimum matrix |
| 7 | `SUPER_ADMIN` | Super Administrator | MBS §10 approved minimum matrix |
| 8 | `LAB_DIRECTOR` | Laboratory Director | MBS §10 approved minimum matrix |
| 9 | `AUDITOR` | Auditor | MBS §15.3 and Arabic table (مدقق). Permission row derived; lab to confirm |
| 10 | `INSTRUMENT_OFFICER` | Instrument Officer | MBS §15.3 and Arabic table (مسؤول الأجهزة). Permission row derived; lab to confirm |
| 11 | `INVENTORY_OFFICER` | Inventory Officer | MBS §15.3 and Arabic table (مسؤول المخزون). Permission row derived; lab to confirm |
| 12 | `TRAINING_COORDINATOR` | Training Coordinator | MBS §15.3 (English only; no Arabic name in the Arabic table). Permission row derived; lab to confirm |
| 13 | `AI_SERVICE` | AI Assistant (service identity) | MBS §15.3 (English only). Permission row derived; lab to confirm |

## 3. Permission matrix (scope notes as seeded)

Cell = scope note from the database. `—` = no grant.

| Role | View | Create | Edit | Assign | Execute | Review | Approve/Sign | Export | Admin |
|---|---|---|---|---|---|---|---|---|---|
| **Sample Reception Officer** `RECEPTION_OFFICER` | requests and samples | requests and receipt | own drafts before close | — | — | — | — | per permission | — |
| **Department Manager** `DEPT_MANAGER` | samples, tasks, resources | distribution and scheduling | allowed operational data | tests | — | — | — | department reports | department setup by delegation |
| **Laboratory Analyst** `ANALYST` | assigned tasks, methods, documents | readings, results, notes | own drafts only | — | assigned tests only | — | — | own task data | — |
| **Technical Reviewer** `TECH_REVIEWER` | raw data, results, QC | review comments | cannot change analyst original entry | return to analyst | — | technical review | separate delegation | technical reports | — |
| **QA Officer** `QA_OFFICER` | quality and audit records | investigation, deviation, CAPA | quality records per workflow | — | — | QA review | QA approval per delegation | quality reports | quality setup |
| **Authorized Approver** `AUTH_APPROVER` | final package | — | — | — | — | final review | approve or sign within delegation | CoA and reports | — |
| **Super Administrator** `SUPER_ADMIN` | technical settings | technical setup | technical setup | — | — | — | — | technical logs | technical administration |
| **Laboratory Director** `LAB_DIRECTOR` | dashboards and reports | administrative decisions | scoped settings by delegation | administrative direction | — | supervision | independent delegation only | administrative reports | approve administrative settings |
| **Auditor** `AUDITOR` (derived) | evidence, records, reports (read only) | — | — | — | — | — | — | reports allowed by scope | — |
| **Instrument Officer** `INSTRUMENT_OFFICER` (derived) | instruments | calibration and maintenance records | instrument status and qualification within scope | — | — | — | — | instrument records | — |
| **Inventory Officer** `INVENTORY_OFFICER` (derived) | reagents, standards, batches | receipt and issue | hold and expiry status | — | — | — | — | — | — |
| **Training Coordinator** `TRAINING_COORDINATOR` (derived) | training and competency | training records | training records | method authorization (not result approval) | — | — | — | — | — |
| **AI Assistant (service identity)** `AI_SERVICE` (derived) | only what the requesting user may read | — | — | — | — | — | — | — | — |

## 4. Lab confirmation required (DEC-36, OPEN)

Role names are confirmed by the specification (§2). The **permission rows** of the following roles were derived from role descriptions, because the approved §10 matrix does not cover them. The lab must confirm each row before the Demo presents them as approved:

- `AUDITOR`, `INSTRUMENT_OFFICER`, `INVENTORY_OFFICER`, `TRAINING_COORDINATOR`, `AI_SERVICE`.

Owner action: arrange the lab review. The agent does not record it as done.

## 5. Known gaps

- RBAC read policies exist (migration 0007, DEC-34). They cover users, user_roles, roles, permissions, role_permissions, samples, test_requests, products. Write policies do not exist yet: writes stay denied by default.
- Scope-based filtering (for example, by department or site) is not in the policies yet. The `scope_note` text is documentation, not enforcement.
- Delegation records (who delegated approval, scope, expiry) are not modelled as data yet.
- The `admin` permission is granted to four roles (Department Manager, Laboratory Director, QA Officer, Super Administrator) for scoped setup. The RBAC screen and the system tables are therefore limited to the Super Administrator role (DEC-35, pending owner confirmation).
- MFA rules (DEC-16) are a product requirement. TOTP enablement for the Demo accounts was cancelled (DEC-26).

## 6. Access decisions (Phase 7)

- DEC-35 (confirmed by owner): system tables (other users' profiles, roles, permissions, role matrix), the audit trail and the RBAC screen: Super Administrator role only (MBS §15.3).
- Operational records (samples, test requests, products, documents, workflows, quality events, instruments, certificates, test results): any user holding `view` (migrations 0007, 0009).
- Notifications: the recipient only, or Super Administrator.
- Own profile and own roles: every signed-in user.

## 7. Tests

`public.run_db_integrity_tests()` (`tests/db/integrity_tests.sql`): T-RBAC-01..07. Latest run: 26/26 PASS, including T-DB-14..16 (F1) (`tests/db/RESULTS_2026-12-27.txt`). `public.run_rls_tests()` (`tests/db/rls_tests.sql`): T-RLS-01..14, impersonating the Demo accounts. Latest run: 14/14 PASS (`tests/db/RLS_RESULTS_2026-12-27.txt`).
