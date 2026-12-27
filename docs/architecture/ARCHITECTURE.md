# SBDMA-LIMS — System and Technical Architecture (Phase 5)

Date: 2026-12-27 · Status: **Proposed for Phase 6 start; Demo baseline accepted under owner delegation.** Architecture follows MBS V1.1 §9 and §12 and the Phase 5 plan (`خريطة تنفيذ SBD.txt`, Phase 5 deliverable: Complete System & Technical Architecture). Decisions are in `ADR.md`. Entities are in `DATA_DICTIONARY.md` and `ERD.md`. Portability is in `PORTABILITY_MATRIX.md`.

## 1. Principles
1. Modular monolith. One deployable app; modules have clear boundaries (MBS §9).
2. Domain rules live in the domain layer, not in the UI, not in the cloud provider (NFR-11).
3. Every external service sits behind an adapter (auth, storage, email, AI, PDF/QR, backup).
4. The server enforces every rule. The UI only helps. RLS is a second line of defence.
5. Records are never physically deleted from the app; they are cancelled, voided or archived with reason (MBS §10.4).
6. No secret is stored in the repository, in logs or in the browser bundle.
7. Only executed tests are reported as executed (DEC-17, Standard 27).

## 2. Layers
| Layer | Responsibility | Demo technology | Stage B |
|---|---|---|---|
| Presentation | Panels per role family, RTL/LTR, responsive UI | Next.js + React + TypeScript, Tailwind CSS | same (container) |
| API | Versioned REST routes, input validation (Zod or equivalent), OpenAPI document | Next.js route handlers | same |
| Domain / service | Workflow rules, calculations, status transitions, separation of duties | TypeScript modules, no UI imports | same |
| Persistence | Repositories, transactions, optimistic locking (`version`) | ORM decided after migration test (ADR-002) | same |
| Adapters | Auth, storage, AI, PDF/QR, email, backup | Supabase Auth / Storage; Vercel-hosted | local identity, MinIO, SMTP |
| Data | PostgreSQL, constraints, RLS, audit tables, migrations | Supabase PostgreSQL (Free) | PostgreSQL in Docker |

Dependency rule: presentation → API → domain → adapters/persistence. The domain never imports from the presentation layer or from a provider SDK.

## 3. Frontend
- Two shells: the **control panel** (for work and administration, dense, dashboards and tables) and the **public/landing pages**. The panel looks different from the public site and keeps the same visual identity (Standard 08).
- Panels per role family (Standard 04): Administration, Laboratory, Quality, Auditor, Executive.
- Operations use AJAX/fetch with explicit states: loading, empty, error, unauthorized, offline (Standards 09, 28).
- Every page has a Page ID from `PAGE_INVENTORY.md` (174 PG rows; reconciled in `PAGE_RECONCILIATION.csv`).
- Arabic (RTL) and English (LTR); UTC storage with site timezone display (BR-13).
- Theme: design tokens separate from logic; a theme may not contain secrets or queries (Standard 07).

## 4. Backend
- Server-side route handlers call domain services. Each handler: authenticate → authorize (RBAC + scope) → validate → run domain rule in a transaction → write audit event → respond.
- Long-running work (reminders, exports, sync replay) runs as scheduled or queued jobs (Standard 18). In Demo these are simple scheduled routes.
- Integrations (instruments, files, notifications) are separate adapters; no vendor call sits inside a page or controller (Standard 14).

## 5. Database
- PostgreSQL; the 52 core entities and the extension entities (see `DATA_DICTIONARY.md`).
- Keys: UUID internal; business numbers unique within scope.
- Constraints: FK, UNIQUE, CHECK (non-negative quantities, logical dates), ON DELETE RESTRICT for operational and reference data. No cascading delete for results or audit.
- Indexes on status, created_at, department_id, sample_id, batch_id, due_at (MBS §10.3).
- Migrations are versioned and repeatable. Each migration has a tested rollback or a documented forward fix.

## 6. Authentication and authorization
- Authentication: Auth Adapter (ADR-003). Demo uses Supabase Auth with email and password plus TOTP MFA (DEC-25, DEC-16).
- Session: secure cookies, idle timeout, revocation when an account is disabled (MBS §11).
- Authorization: RBAC with scope (site, department, sample context). Minimum matrix approved as the Demo baseline (CON-002 / Phase 4 report, 13 roles, 7 workflows).
- Separation of duties: the same person may not create and approve the same result; technical approval is not granted by default to a manager or system admin (separation-of-duties rule, MBS RBAC section).
- Every API route is checked on the server. RLS policies mirror the most important rules (e.g. a user sees only records in their scope).

## 7. APIs and services
- REST, JSON, versioned under `/api/v1/`. Documented with OpenAPI (generated in Phase 13).
- Idempotency keys on every write that can be replayed from the offline queue (ADR-006).
- Error model: stable error codes, no stack traces or secrets in responses (Standard 28).
- Rate limits and input size limits on public routes.

## 8. Storage and integrations
- Files: Object Storage Adapter (ADR-004). Metadata and SHA-256 are stored in the database. Files are never public by URL; access is checked per request.
- Instruments: no live connection in the Demo. Raw files (HPLC/GC) are uploaded with metadata, checksum and parser version; UV-Vis/FTIR and balances are manual or file-based (MBS §14).
- Notifications: in-app first; email only where configured. No email provider is enabled in the Demo unless a free option is confirmed.

## 9. Audit trail
- `audit_events` is append-only (ADR-008). Each event: actor, action, entity, before/after hash, reason, time (UTC), request ID.
- Passwords, keys and payment data are never logged (Standard 16).
- Custody events (`custody_events`) and AI policy events (`ai_policy_events`) use the same append-only rule.

## 10. Offline-first and sync
- PWA with a read-only cache and a limited queue (ADR-006, DEC-12).
- Sync tables: `sync_devices`, `sync_queue_items`, `sync_conflicts`, `sync_audit_events`, `offline_policy_rules` (Readiness §5.4).
- Rule: the server validates every replayed operation as if it were new. Conflicts for sensitive records go to a human.
- Offline data is wiped on logout (`wipe_on_logout`).

## 11. AI architecture
- Advisory assistant only (ADR-005). Retrieval respects the user's permissions. Every documentary answer shows citations.
- Entities: `ai_sources`, `ai_chunks`, `ai_sessions`, `ai_messages`, `ai_retrieval_citations`, `ai_feedback_evaluations`, `ai_model_registry`, `ai_policy_events` (Readiness §5.3).
- No AI output changes a record status, a result, a limit or a permission.

## 12. Security controls (summary)
- MFA (TOTP) for administrators and approvers; recommended for all (DEC-16).
- Secrets only in environment variables; `.env` files and tokens are excluded from git (`.gitignore`).
- Least-privilege database roles for the app; no service key in the browser.
- Dependency lockfile and audit, planned for each phase (Standard 41). No CI pipeline exists yet.

## 13. Quality gates and test strategy
- Unit tests (Vitest), integration tests, end-to-end tests (Playwright), security checks, performance check, and restore test (AT-14). Test IDs follow DEC-17.
- Nothing is reported as executed until it runs. Each phase ends with a Stage Exit Report.

## 14. Deployment
- Stage A: Vercel Hobby + Supabase Free. Production branch change is pending (R-05); a temporary build-skip rule stops builds from `main` (see the execution log, section 10e).
- Stage B: Docker Compose on a local server; PostgreSQL; MinIO; local identity. Defined in Phase 15 (B10).

## 15. Open items for owner / other approvers
- Security, IT, QA and operations sign-off on this architecture (MBS §20).
- ADR ratifications listed in `ADR.md`.
- Choice of ORM after the migration test (ADR-002).
- Decision on which workflow steps are configurable (ADR-010).
