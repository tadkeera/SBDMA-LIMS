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
| DEC-31 | C-11 custody overlap: `custody_events` is the canonical custody table; `chain_of_custody_events` is a view over it (`security_invoker`). Migration 0005. | **Agent decision (delegated by owner 2026-12-27, label DEC-31 agent, delegated). PENDING owner confirmation.** Owner instruction was "choose one custody table". Guarded drop: 0005 raises if the old table has rows (it had 0). Rollback check: DDL in a transaction confirmed the table/view swap is reversible. | C-11 |
| DEC-32 | T-RBAC-03 rule: admin rights and approval rights may coexist only when the approval is conditional on a delegation. Replaces the stricter "no role combines admin and approve_sign" rule. Adds T-RBAC-07 (every approve_sign grant is delegation-scoped). | **Agent decision, PENDING owner confirmation.** Reason: the approved matrix gives LAB_DIRECTOR and QA_OFFICER admin and a delegated approval right. The old test was stricter than the approved matrix. Rule source: MBS §10 separation-of-duties rule. The seed was not changed. | T-RBAC-03 |
