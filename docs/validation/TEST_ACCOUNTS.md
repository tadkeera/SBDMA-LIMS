# Test accounts register (SIMULATED)

Document: SBDMA-LIMS test-account register, Wave 1 (DEC-64, owner decision 2026-12-28).
Scope: OQ and build testing only. Every account here is synthetic. It is not a real person and must never be used for real operations.

## 1. Rules

- Project: Supabase `fuibcbzujdhrbwrnkzxu` (the only project in scope). Branch `main` only.
- Until the production gate is passed, this project is the development and OQ validation environment.
- E-mail: `<slug>.test@sbdma-lims.invalid` (reserved `.invalid` domain, cannot receive mail).
- Display name and auth metadata carry the marker `(SIMULATED)` and `test_account: true`.
- Passwords are random, stored only in `/home/user/work/test_accounts_credentials.txt` (mode 600, outside the repo). They are not in git or in this register.
- No account here holds `approve_sign` through a derived role (DEC-58). Verified by integrity test T-DB-42.
- Accounts are created by `tools/seed_test_accounts.py` (idempotent). Removal before go-live: see section 4.

## 2. Accounts and role mapping

The owner's list used role names that differ from the database codes. Mapping approved by the owner (DEC-64, item 3). Database codes are the only source of truth.

| Account (username) | Owner's name in the approved list | Database role code | `approve_sign` | Source of role |
|---|---|---|---|---|
| test.reception | SAMPLE_RECEPTION_OFFICER | RECEPTION_OFFICER | no | roles table |
| test.dept-manager | DEPARTMENT_MANAGER | DEPT_MANAGER | no | roles table |
| test.dept-manager-micro | DEPARTMENT_MANAGER (department scope) | DEPT_MANAGER, scope_type = department (DEMO-MICRO only) | no | user_roles, DEC-70 (2C-1). SIMULATED, .invalid. Used for DEPT_SCOPE_MISMATCH (403) over HTTP in oq-api.mjs (W2-G-dept-scope). The organization-scoped test.dept-manager is unchanged. |
| test.tech-reviewer | TECHNICAL_REVIEWER | TECH_REVIEWER | yes | roles table |
| test.auth-approver | AUTHORIZED_APPROVER | AUTH_APPROVER | yes | roles table |
| test.auditor | AUDITOR | AUDITOR | no (DEC-58) | roles table |
| test.instrument-officer | INSTRUMENT_OFFICER | INSTRUMENT_OFFICER | no (DEC-58) | roles table |
| test.inventory-officer | INVENTORY_OFFICER | INVENTORY_OFFICER | no (DEC-58) | roles table |
| test.training-coordinator | TRAINING_COORDINATOR | TRAINING_COORDINATOR | no (DEC-58) | roles table |
| test.ai-service | AI_SERVICE | AI_SERVICE | no (DEC-58) | roles table |
| test.lab-director | LAB_DIRECTOR | LAB_DIRECTOR | yes | roles table (exists, approved in the 173-page list) |

Existing synthetic demo accounts (from the earlier demo seed, not created by this register): `demo.admin` (SUPER_ADMIN), `demo.analyst` (ANALYST), `demo.qa` (QA_OFFICER).

## 3. Verification (2026-12-28)

- Linked: each `test.*` user has `auth_user_id` set and one role in `user_roles`, scope organization `DEMO-ORG`.
- Integrity test T-DB-42: the five DEC-58 accounts (`test.auditor`, `test.instrument-officer`, `test.inventory-officer`, `test.training-coordinator`, `test.ai-service`) return `has_perm('approve_sign') = false`.
- Result file: `tests/db/RESULTS_2026-12-28_WAVE1.txt`.

## 4. Removal before go-live (Go-Live Cutover)

Before the production gate, remove all `test.*` accounts and their links. This removes only synthetic accounts; `audit_events` remain append-only and are not deleted (DEC-09, DEC-14). Removal script: to be written with the cutover runbook (not yet built). Until then this section is a requirement, not a completed step.

## 5. Open points (not decided here)

- A separate staging project does not exist. The owner accepted this project as the development and OQ environment (DEC-64). Production will need a clean database built from the frozen migrations (0001..N), with no test rows.
- `AI_SERVICE` has a login account only because the owner listed it. A service identity is normally not a human login. Owner to confirm whether it should stay (DEC-64 follow-up).
