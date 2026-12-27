# RBAC Matrix (Demo)

**Status:** seeded in the Supabase Demo database by migration `0006_rbac_seed.sql` and `0005` (scope column). Synthetic Demo scope only (DEC-07).  
**Owner approval:** the owner approved the minimum RBAC matrix and the role list (DEC-16 and the 2026-12-27 instruction). The 8 roles in §10 are the approved baseline.  
**Not verified:** role display names are agent-drafted and are not yet checked against MBS table 26 (Arabic role list). The 5 derived roles below need lab confirmation.  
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
| 9 | `AUDITOR` | Auditor | derived from role description (confirm with lab) |
| 10 | `INSTRUMENT_OFFICER` | Instrument Officer | derived from role description (confirm with lab) |
| 11 | `INVENTORY_OFFICER` | Inventory Officer | derived from role description (confirm with lab) |
| 12 | `TRAINING_COORDINATOR` | Training Coordinator | derived from role description (confirm with lab) |
| 13 | `AI_SERVICE` | AI Assistant (service identity) | derived from role description (confirm with lab) |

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

## 4. Lab confirmation required

The following roles and their rows were not in the §10 approved matrix. Each one is derived from the role description. The lab must confirm the role, its scope and each permission before the Demo claims them as approved:

- `AUDITOR` (Auditor)
- `INSTRUMENT_OFFICER` (Instrument Officer)
- `INVENTORY_OFFICER` (Inventory Officer)
- `TRAINING_COORDINATOR` (Training Coordinator)
- `AI_SERVICE` (AI Assistant (service identity))

## 5. Known gaps

- Role names and the role list are not yet checked against MBS table 26. A verification step is open.
- Permission rules are not yet enforced by RLS. RBAC-based RLS policies are Phase 7 work; the Phase 7 web app checks permissions in server code, and the database has RLS denying direct table access to anon and authenticated users.
- Delegation records (who delegated approval, scope, expiry) are not yet modelled as data. Only the scope note carries that rule.
- Multi-factor authentication rules (DEC-16) are a product requirement; TOTP enablement is not applied to the Demo accounts (task cancelled, DEC-26).

## 6. Tests

`public.run_db_integrity_tests()` (`tests/db/integrity_tests.sql`): T-RBAC-01..07. Latest run: 23/23 PASS (`tests/db/RESULTS_2026-12-27.txt`).
