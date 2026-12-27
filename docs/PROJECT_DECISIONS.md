# SBDMA-LIMS — Project Decisions Log (ADR-lite)

Date: 2026-12-27. Each significant decision: statement, status, and source. Decisions marked OPEN or Proposed require owner confirmation before they are treated as binding.

| ID | Decision | Status | Source / link |
| --- | --- | --- | --- |
| DEC-01 | Stack: Next.js + React + TypeScript; Supabase (Postgres, Auth, Storage, RLS); Vercel hosting | Accepted (owner prompt §8, MBS 2.1) | Owner's execution prompt |
| DEC-02 | MBS V1.1 is the governing spec; V1.0 kept verbatim in annex; no final approval claimed | **Confirmed by owner (2026-12-27: "نعم")** | C-02 |
| DEC-03 | Build on existing GitHub repo main; no re-initialization; phase commits on main (no unnecessary branches) | Accepted (MBS 37.2, prompt §16) | C-13 |
| DEC-04 | Use existing Supabase project fuibcbzujdhrbwrnkzxu (SBDMA-LIMS). Do not touch Lab-Calibration (pjvjxrotjnlozaeereok) | Accepted (owner prompt §2) | Phase 1 inventory |
| DEC-05 | Use existing Vercel project sbdma-lims (prj_KR8b5HhohDtbtBXmakjKGGJ0HEb9). Do not touch other Vercel projects | Accepted (owner prompt §2) | Phase 1 inventory |
| DEC-06 | Modular monolith + Infrastructure Adapter Layer (auth, storage, jobs, notifications, AI). Domain logic not in Supabase/Vercel-specific code | Accepted (MBS 2.1, 12.1, NFR-11) | — |
| DEC-07 | Demo data is synthetic and labelled DEMO / SIMULATED in UI, reports and certificates | Accepted (MBS 0, 3) | — |
| DEC-08 | Requirement IDs preserved; new IDs use ADD-, PG-, WF-, STD-, T- prefixes; no renumbering | Accepted (MBS 0) | — |
| DEC-09 | No hard delete of operational or audit records; cancel/void/archive with reason; RLS enabled on all tables | Accepted (MBS 10.4, 13.1) | — |
| DEC-10 | UTC storage; display in site timezone | Accepted (BR-13) | — |
| DEC-11 | AI assistant is advisory only; provider replaceable; Demo uses synthetic documents only; no real data to external AI until privacy approval | **Accepted by owner (2026-12-27): synthetic docs via replaceable adapter; no real provider data sent** | C-15 |
| DEC-12 | Offline Demo scope: read-only cache, queued notes, sync queue with idempotency and conflicts; no offline result entry, approval, CoA or admin changes | **Accepted by owner (2026-12-27): minimal scope** | C-08 |
| DEC-13 | Electronic signatures record identity, meaning, time and record hash; no legal-equivalence claim | Accepted (MBS 0, 14) | C-16 |
| DEC-14 | Audit events append-only; no delete role; corrections are new linked events | Accepted (MBS 14, BR-12) | — |
| DEC-15 | Quality (CAPA, deviations, change control) placed under M06 extended scope | **Accepted by owner (2026-12-27)** | C-05 |
| DEC-16 | MFA required for Super Administrator, Authorized Approver and QA Officer; recommended for all users | **Accepted by owner (2026-12-27)**. Previously proposed (MBS 14 says mandatory for admin/approvers, recommended for all) | NFR-04 |
| DEC-17 | Test IDs: T-<REQ-ID>-nn for requirement tests; AT-nn for acceptance tests; status NOT EXECUTED until run | Accepted (prompt §15) | — |
| DEC-18 | Production deployment requires explicit owner authorization; Demo/Preview deployment allowed after Phase 13 checks | Accepted (prompt §17, MBS 23). **Owner decision 2026-12-27: auto-production on push must be disabled; manual step pending (see R-05)** | C-09 |
| DEC-19 | Plan limits (Vercel Hobby, Supabase plan) must be verified before claiming availability, backup or RPO/RTO | **Owner decision (2026-12-27): use FREE plans only (Vercel Hobby, Supabase Free). Do not perform any action that requires a paid subscription.** No availability/backup/RPO/RTO claims. | C-10 |
| DEC-20 | Standards applicability: 43 items; N/A only with justification and owner confirmation | **Confirmed by owner (2026-12-27: "نعم"), including STD-42** | STD-42 |
| DEC-21 | Build sequence: body B0–B10 governs; V0–V4 used only as release labels (C-21) | **Accepted by owner (2026-12-27: "نعم", as recommended)** | MBS_V1.1_PHASE4_CONSOLIDATION_REPORT §4 |
| DEC-22 | Demo non-commercial status (Vercel Hobby Terms §4; C-19) | **Confirmed by owner (2026-12-27): the Demo is NOT for commercial use** | Vercel Terms (2026-10-19) |
| DEC-23 | Location and cadence of self-made database exports (free plan has no automated backups; C-17) | **Accepted by owner (2026-12-27): weekly self-export, synthetic data only, storage LOCAL (computer or phone). Tool: tools/backup_export.sh; runbook: docs/BACKUP_RUNBOOK.md** | Supabase backup docs |
| DEC-24 | NFR-02 99.5% not claimed on free plans; recorded as target only (C-18) | **Accepted by owner (2026-12-27): recorded as target, no availability claim** Supabase pricing (no uptime SLA on Free) |
| DEC-25 | MFA on Supabase Free (C-22) | **Verified 2026-12-27: TOTP (authenticator app) is included on Free; phone MFA is a paid add-on and is excluded. Decision: Demo uses TOTP only.** | supabase.com/docs/guides/auth/auth-mfa/totp; supabase.com/pricing |
| DEC-26 | Owner action 'enable TOTP on the Supabase owner account' (MFA-OWNER) | **Cancelled by owner 2026-12-27** (not required). Product MFA rule DEC-16 unchanged. | owner message |
| DEC-27 | R-05: Vercel production branch change | **Deferred by owner to the end of the project (2026-12-27).** Interim control stays on: build-skip rule for `main` (log 10e), verified by CANCELED deployment `dpl_Hb6Y2qkmmkH3pVHNRsz4rLL66org`. | owner message |
| DEC-28 | ADR-001, 003, 004, 005, 007, 008 (Demo) | **Ratified by owner 2026-12-27** (Demo scope). MBS §20 sign-offs by operations, QA, IT and security remain separate and are still pending. | owner message |
| DEC-29 | C-06 training/competency entities and C-07 ELN entities | **Approved by owner 2026-12-27**: training_courses, training_records, method_authorizations, eln_templates, eln_entries, eln_entry_steps. | owner message |
| DEC-30 | Start Phase 6 (database implementation, Supabase Free) | **Approved by owner 2026-12-27.** Synthetic data only (DEC-07). Build gate E (MBS §20 sign-offs) still PENDING; Phase 6 proceeds under owner instruction. | owner message |
| DEC-31 | C-11 custody overlap: `custody_events` is the canonical custody table; `chain_of_custody_events` is a view over it (`security_invoker`). Migration 0005. | **Confirmed by owner (2026-12-27): "اعتمد جميع النقاط".** Originally agent decision (delegated). Owner instruction was "choose one custody table". Guarded drop: 0005 raises if the old table has rows (it had 0). Rollback check: DDL in a transaction confirmed the table/view swap is reversible. | C-11 |
| DEC-32 | T-RBAC-03 rule: admin rights and approval rights may coexist only when the approval is conditional on a delegation. Replaces the stricter "no role combines admin and approve_sign" rule. Adds T-RBAC-07 (every approve_sign grant is delegation-scoped). | **Confirmed by owner (2026-12-27): "اعتمد جميع النقاط".** Originally agent decision. Reason: the approved matrix gives LAB_DIRECTOR and QA_OFFICER admin and a delegated approval right. The old test was stricter than the approved matrix. Rule source: MBS §10 separation-of-duties rule. The seed was not changed. | T-RBAC-03 |
| DEC-33 | Column-type review plan (`docs/architecture/COLUMN_REVIEW_PLAN.md`) | **Approved by owner (2026-12-27): \"اعتمد جميع النقاط\".** Schema types stay as they are until each review item is decided and tested. | Phase 6 condition (1) |
| DEC-34 | Phase 7 scope: continue with RBAC read policies (migration 0007), app tests, and the Page Inventory structure routes (B1 gate: no missing pages). Writes stay denied by default until later phases. | **Agent decision under owner delegation (2026-12-27: \"قرر هل تستمر المرحلة 7 ... واكمل ما تبقى\").** Owner approval of Phase 7 exit still pending. | MBS §24 B1, B2 |
| DEC-35 | System tables (users of others, roles, permissions, role_permissions) and the RBAC screen are readable by the Super Administrator role only. The matrix `admin` permission alone is not enough, because §10 gives it to Department Manager and QA for scoped setup. | **Confirmed by owner (2026-12-27): \"اعتمد نقطه 1\".** Audit trail is also Super Administrator only (migration 0009). | MBS §15.3, §10 |
| DEC-36 | Lab confirmation of the five derived roles and of the permission rows for derived roles | **Owner approved the arrangement (2026-12-27).** Lab request: `docs/LAB_REVIEW_REQUEST.md`. The build agent wrote proposals under each question, labelled as proposals. **Proposals are NOT lab answers. Lab confirmation is still OPEN.** | RBAC_MATRIX §4 |
| DEC-37 | Remaining B1 and B2 modules stay in Phase 7 and are completed there (audit, notifications, documents, workflows, quality, instruments, certificates, settings, role workspace). | **Owner decision (2026-12-27): \"نعم تبقى ضمن مرحلة 7 وقم باكمالها\".** Built as read-only screens with RLS (migration 0009). Write screens are not in Phase 7 scope unless the owner adds them. | MBS §24 B1, B2 |
| DEC-38 | Column review execution order: F1 first (test_results value split), then F2 to F8. Lab inputs as listed in COLUMN_REVIEW_PLAN §5. | **Owner approved (2026-12-27): \"اعتمد نقطه 4\".** F1 structural step done (migration 0008). Rounding and significant-figure rules still need lab input. | COLUMN_REVIEW_PLAN |
| DEC-39 | Phase 7 Conditional Pass (`docs/stage-reports/PHASE_7_EXIT_REPORT.md`, revision 2): owner accepts the listed conditions. | **Owner accepted the conditions (2026-12-27): \"اعتمد الشروط\".** Phase 7 is closed as Conditional Pass. Gate B1 does not pass until GAP-10 is complete (DEC-40). Phase 7 approval is recorded as conditional, not full. | PHASE_7_EXIT_REPORT §16 |
| DEC-40 | Per-page specifications (GAP-10) are written by the owner. Template: `docs/PAGE_SPEC_TEMPLATE.csv` (173 Page IDs). | **Owner decision (2026-12-27): \"المالك هو من يكتب المواصفات\".** The agent does not write field, validation or state specifications. | GAP-10 |
| DEC-41 | Column review F2 (ai_retrieval_citations.relevance_score to numeric(5,4), CHECK 0..1) | **Done under the approved order (DEC-38), migration 0010.** Tests T-DB-17..18 PASS. | COLUMN_REVIEW_PLAN §2 |
| DEC-42 | Column review F3 (result model, migration 0011): result type and precision on `test_definitions`, LIST values in `result_list_values`, one value rule per result type (NUMERIC / TEXT / PASS_FAIL / LIST), `test_results.unit` replaced by `unit_id` (units_of_measure), audit trigger on results. | **Owner approved (2026-12-27): "اعتمد جميع القيم".** Migration 0011 applied to Demo DB. T-DB-14..16 rewritten for the new model. Integrity 28/28, RLS 14/14. Demo parameters are labelled DEMO-PROPOSED: decimal_places=2 and rounding "half-up, pending lab" on DEMO-TST-ASSAY; PASS_FAIL, TEXT and LIST synthetic parameters. **Lab confirmation of result types, precision, rounding and LIST values is still OPEN.** `result_list_values` has no grant to `authenticated` (not on the T-DB-09 allow-list). | COLUMN_REVIEW_PLAN F3 |
| DEC-43 | Column review F4 (partial): `samples.status` restricted to the 20 values of the MBS §15.4 Sample Lifecycle (migration 0012); demo value `received` changed to `Received`. Other 28 status columns with no MBS state list are recorded as gaps and are NOT constrained (no states invented). Gaps include `test_requests.status` (value `submitted`), `users.status` and `organizations.status` (value `active`). | **Agent decision under DEC-38 (column review order). Owner may reverse.** Test T-DB-19 added (integrity now 29 checks). | COLUMN_REVIEW_PLAN F4 |

## Mapping: uploaded lab response (SBDMA-LIMS-LAB-REV-001) to this register

No approved entry is renumbered. The uploaded document numbers its items DEC-36..40. Each one maps to this register as follows:

| Uploaded document | Topic | Register entry |
|---|---|---|
| DEC-36 | Roles (§A) | DEC-36 (same topic, OPEN, lab) |
| DEC-37 | Rounding (§B, F1) | No register entry. Lab input in COLUMN_REVIEW_PLAN §5 (register DEC-37 is the B1/B2 module scope, a different topic). |
| DEC-38 | Result types (§C, F3) | DEC-42 (F3 applied for Demo; values PROPOSED) |
| DEC-39 | Status lists (§C, F4) | DEC-43 (samples.status follows MBS §15.4; no lab input needed for this list). Other status columns: gaps, see DEC-43. |
| DEC-40 | Units (§D) | DEC-42 (units_of_measure reused) |

Status of the uploaded document: **PROPOSALS. Not lab-confirmed.** It requires lab confirmation wherever input is missing (DEC-36 stays OPEN).
