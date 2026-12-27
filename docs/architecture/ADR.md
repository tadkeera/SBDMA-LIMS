# SBDMA-LIMS — Architecture Decision Records (ADR-001..010)

Date: 2026-12-27 · Source of the list: MBS V1.1 §11 ("ADRs required"). Each record has the recommendation from the spec, the decision for the Demo, and what is still open.

**Approval status.** The owner delegated technical decisions to the build agent on 2026-12-27 ("قم بعمل واعتماد كل ما تراه مناسبا"). Records marked **Accepted (Demo)** are approved for Phase 5 and Phase 6 work. Records marked **Accepted (Demo) — ratification pending** touch security, data or legal topics. MBS §20 and §15.1 require sign-off by operations, QA, IT and security, and that sign-off has not been given. Those records stay open until it is.

Free-plan limits (DEC-19) apply to every record. No record assumes a paid plan.

| ADR | Topic | Status |
|---|---|---|
| ADR-001 | Hosting stage | Accepted (Demo) — ratification pending (data location, backup owner) |
| ADR-002 | Database | Accepted (Demo) |
| ADR-003 | User identity | Accepted (Demo) — ratification pending (IT: SSO/LDAP choice) |
| ADR-004 | Files | Accepted (Demo) — ratification pending (security: encryption, retention) |
| ADR-005 | AI | Accepted (Demo) — ratification pending (security/QA: data class, processing location) |
| ADR-006 | Offline | Accepted (Demo) |
| ADR-007 | Electronic signature | Accepted (Demo) — ratification pending (QA/legal: scope) |
| ADR-008 | Audit trail | Accepted (Demo) — ratification pending (QA: retention) |
| ADR-009 | Multi-site scope | Accepted (Demo) |
| ADR-010 | Workflow engine | Accepted (Demo) |

---

## ADR-001 — Hosting stage
- **Context:** Stage A (Demo) is Vercel Hobby + Supabase Free. Stage B is on-premises. Both must be possible without a rewrite.
- **Decision:** Stage A = Vercel (app) + Supabase (PostgreSQL, Auth, Storage). Stage B = Docker containers + PostgreSQL + object storage (MinIO or S3-compatible) + local identity. Ports between the two are defined in `PORTABILITY_MATRIX.md`.
- **Consequences:** Stage A success does not close Stage B. AT-34 (portability PoC) is required before Stage B.
- **Free-plan limits:** Vercel Hobby is non-commercial (DEC-22). Supabase Free has no automated backups and pauses after inactivity (C-17, C-19). The Demo is not for commercial use.
- **Open:** data location and backup owner for any real data (not allowed in Demo, DEC-07).

## ADR-002 — Database
- **Decision:** PostgreSQL with versioned, repeatable migrations. UUID internal keys; business IDs (sample_no, request_no, certificate_no) are unique within scope. ORM (Prisma or Drizzle) is chosen after a migration test (MBS §12). Until then SQL migrations are the source of truth.
- **Consequences:** Constraints (FK, UNIQUE, CHECK) live in the database. RLS is a second line of defence, not the only one.
- **Open:** PostgreSQL extensions and the index plan (Phase 6).

## ADR-003 — User identity (Auth Adapter)
- **Decision:** The application talks to an Auth Adapter interface (login, session, MFA check, user lookup). Demo implementation: Supabase Auth. Stage B: local identity or LDAP/AD behind the same interface. Supabase Auth is not called from domain code.
- **MFA:** TOTP only in the Demo (DEC-25: TOTP is included on Supabase Free; phone MFA is a paid add-on and is excluded). Required for Super Admin, Authorized Approver and QA Officer; recommended for all (DEC-16).
- **Open (IT):** SSO/LDAP/AD choice for the on-premises site.

## ADR-004 — Files and object storage
- **Decision:** An Object Storage Adapter with two implementations: Supabase Storage (Demo) and an S3-compatible store such as MinIO (Stage B). Files are stored outside the database with metadata and SHA-256 hash (MBS §10.3).
- **Free-plan limit:** about 1 GB for files on Supabase Free (C-20). Demo uses small synthetic files only.
- **Open (security):** encryption at rest for Stage B, retention periods, and the backup of files (Supabase database backups do not include Storage files, see BACKUP_RUNBOOK.md).

## ADR-005 — AI assistant
- **Decision:** Advisory only. A provider-independent interface with a model registry (`ai_model_registry`). Retrieval uses only documents the user may already see; permissions are inherited from the source (MBS §11, Standard 40). The AI cannot approve results, change limits or bypass RBAC. Demo uses synthetic documents only (DEC-11).
- **Open (security/QA):** whether processing is local or external, and the data class allowed for each provider. No external provider is enabled in the Demo.

## ADR-006 — Offline
- **Decision:** Progressive Web App with a limited set of offline operations: read-only cache, queued notes, and a sync queue with idempotency keys and conflict records (DEC-12). Sensitive approvals, result entry and custody transfers are online-only.
- **Consequences:** Server-side validation applies to every replayed operation. Conflicts are shown to a person; they are not resolved silently.

## ADR-007 — Electronic signature
- **Decision:** Internal test signature, separate from any legal or qualified signature. Each signature records signer, meaning, time, record reference and the authentication event (`electronic_signatures.auth_event_id`). Re-authentication is required at signing.
- **Open (QA/legal):** which records require a legally binding signature. Until decided, the Demo labels all signatures as internal test signatures.

## ADR-008 — Audit trail
- **Decision:** Append-only `audit_events`. Application roles have no UPDATE or DELETE on audit tables. Corrections are new linked events (DEC-14). Exports are logged. Partitioning by time is added only after the size is measured (MBS §10.3).
- **Open (QA):** retention period and who may export.

## ADR-009 — Multi-site scope
- **Decision:** Data scope supports organization → site → department (MBS §10). The Demo runs one organization with one site and two or more departments. Row-level scope uses site_id and department_id.
- **Open:** the number of real sites and the isolation rules between them (not needed for the Demo).

## ADR-010 — Workflow engine
- **Decision:** States and transitions are configurable data (`workflow_definitions`, `workflow_instances`, `workflow_tasks`). The server enforces transition rules, separation of duties and signature requirements. Configuration may change which steps exist; it may not bypass checks in code.
- **Open:** which parts are configured by admins and which are fixed in code. Proposal: fixed in code = approval rules, separation of duties, signature requirement and audit; configurable = step names, due times and notification targets.
