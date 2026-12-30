# SBDMA-LIMS — Requirements Gap & Conflict Register

Date: 2026-12-27. Gaps from Requirements & Architecture Audit V1.0 (GAP-01..16) and conflicts found while reading MBS V1.1, SRS, Readiness V1.1, Prompt LIMS, Professional Standard V2.0 and the owner's execution roadmap.

## 1. Gaps (audit GAP-01..16)

| Gap ID | Priority | Gap | Action taken in Phase 2 | Status |
| --- | --- | --- | --- | --- |
| GAP-01 | Critical | No full RTM | Created: docs/REQUIREMENTS_TRACEABILITY.md covering FR, BR, NFR, ADD, AT-01..34, pages, modules, roles, entities, planned tests. | Partially closed — rows SPECIFIED; tests NOT EXECUTED; per-row test case authoring pending. |
| GAP-02 | Critical | Entities for six extensions | CLOSED IN DATABASE 2026-12-28 by migration 0014 (DEC-59): 11 extension tables created with deny-by-default RLS, row-meta and audit triggers. Still open: write screens and workflows for these entities (later phases). | Closed structurally; UI pending |
| GAP-03 | High | Regulatory library detail | Entities and workflow WF-REG-01 identified; AT-15..17 defined. | Entities in DATA_DICTIONARY §B (5.2). Detailed FS still Phase 7/8. | Phase 5 partly done |
| GAP-04 | High | AI governance detail | ADD-AI entities, WF-AI-01, AT-18..21, policy events mapped. | RAG and governance design in ARCHITECTURE §11 and ADR-005; provider choice needs security ratification. | Phase 5 partly done |
| GAP-05 | High | Offline capability matrix | Offline Capability Matrix (readiness §7) reproduced in ADD-OFF / DEC-12. | OPEN — policy approval needed (C-08). |
| GAP-06 | High | Acceptance tests for extensions | AT-15..AT-34 defined (readiness §8) and mapped. | Partially closed — tests not written or executed. |
| GAP-07 | High | Standards applicability | docs/STANDARDS_APPLICABILITY_MATRIX.md: STD-01..43 proposed Applicable/Partial/N/A with evidence. | Partially closed — owner must confirm (STD-42). |
| GAP-08 | High | Stage exit report completeness | Stage Exit Report template in docs/STAGE_EXIT_REPORT_TEMPLATE.md (MBS 6, 18.1, 43). | Closed for template; applied at each phase end. |
| GAP-09 | Medium | STARLIMS and Sapio missing from benchmark | Recorded as C-03; scheduled for Phase 3 benchmark report. | OPEN — Phase 3. |
| GAP-10 | Medium | Page inventory not atomic | CLOSED 2026-12-28. Owner-approved page specification for all 173 pages (APPROVED_BY_OWNER, docs/PAGE_SPEC_MASTER_APPROVED_173.csv; signed sheet in docs/SBDMA_LIMS_PAGE_SPEC_MASTER_173-v2.xlsx). Owner approval only; not a lab or QA sign-off (DEC-49, MBS §20). |
| GAP-3A-DIRECT-SELECT | High | Five Wave 1/2 tables are still directly readable by `authenticated` (`oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`), and `units_of_measure` is a documented reference exception. Source: DEC-75 (temporary exception). | Move dash/oos, dash/exec, dash/kpi and w1/options reads to `wf_*` functions, then revoke direct SELECT in a cumulative migration before Wave 3 closes. | OPEN — must close inside Wave 3. |
| GAP-11 | Medium | Workflow specs missing for some modules | WF-COC-01, WF-REG-01, WF-AI-01, WF-OFF-01, WF-VAL-01, WF-RES-01 from readiness §6 mapped. Documents, calibration, stock, training, stability and change workflows still to specify. | OPEN — Phase 5. |
| GAP-12 | Medium | UX/Theme/AJAX acceptance | Mapped to STD-07/08/09 and NFR-08..10 with UI test IDs. | OPEN — UI tests Phase 7/11. |
| GAP-13 | Medium | Portability unproven | AT-34 and ARCH-01 planned; Portability Matrix in Phase 5 (ADR). | Design: PORTABILITY_MATRIX.md. Proof: AT-34 PoC NOT EXECUTED (Phase 12). | Design done; proof open |
| GAP-14 | Medium | Standards count conflict | Recorded as C-01; 43 numbered items adopted. | Closed by decision proposal — owner confirm. |
| GAP-15 | Medium | RBAC matrix | Role list (MBS 15.3) and permissions referenced by FR-045; full matrix (view/create/edit/delete/assign/review/approve/export/admin) pending. | OPEN — Phase 5 RBAC matrix. |
| GAP-16 | Medium | Data dictionary not physical | Entity names listed; field-level dictionary pending. | Key-field dictionary: DATA_DICTIONARY.md. Physical schema: migration 0001 (96 tables), 0002 (indexes, checks, triggers). Column-by-column type review still open. | Partly closed (Phase 6) |

## 2. Conflicts and open decisions (C-xx)

Rule (MBS §5, SRS §4): conflicts are recorded with both statements, the source, a proposed resolution, and are not silently resolved.

| ID | Topic | Conflict (both sides) | Proposed resolution | Status | Decision needed from |
| --- | --- | --- | --- | --- | --- |
| C-01 | Standards count | Prompt/Readiness: '41' standards in intro of Professional Standard V2.0; body numbered 01–43. | Adopt 43 numbered items; record source inconsistency. | Proposed (GAP-14) | Owner confirm |
| C-02 | Baseline status of MBS V1.0 | MBS V1.0 declares itself 'approved baseline'; Audit & Readiness state V1.0 is NOT a closed contract. | V1.1 governs; V1.0 kept verbatim in Annex A. Not treated as final approval. | Proposed | Owner confirm (DEC-02) |
| C-03 | Reference systems set | Prompt LIMS lists 5 systems (LabWare, SampleManager, LabVantage, STARLIMS, Sapio); MBS benchmarks LabWare, SampleManager, LabVantage, SENAITE (+OpenLab). | Add STARLIMS and Sapio to reference register as functional context only. | Proposed (GAP-09) | Phase 3 |
| C-04 | Entity count vs table | MBS states 52 entities; several rows group multiple tables (roles/permissions, deviations/capa, reagents/lots). | Normalize to separate tables in Data Dictionary; keep original group names in RTM. | Proposed (GAP-16) | Phase 5 |
| C-05 | Quality module missing | CAPA, Deviations, Change Control, Internal Audits are in the mandatory roadmap and Page Inventory (QLT) but no numbered module in 24-module catalog. | Place under M06 (OOS & Quality) as extended scope; keep IDs; owner to confirm module boundary. | OPEN | Owner (DEC-15) |
| C-06 | Training & competency entities | FR-014 and BR-01 require analyst qualification and method authorization; no such entity in the 52-entity list. | Approved (DEC-29); tables in migration 0001 | CLOSED | Phase 6 (done) |
| C-07 | ELN entities | FR-040 (ELN/LES) requires templates/steps/entries; no ELN table in 52-entity list. | Approved (DEC-29); tables in migration 0001 | CLOSED | Phase 6 (done) |
| C-08 | Offline priority | FR-049 is P2, but MBS 15.5 and ADD-OFF require Queue/idempotency/conflict detection; Offline is named as a Demo capability (MBS 3). | Implement minimal Demo Offline (queue, idempotency, conflict view) with prohibited list; full scope later. | OPEN | Owner confirm (DEC-12) |
| C-09 | Production scope vs Demo | Mandatory prompt asks for production deployment (Phase 15); MBS says Demo is not regulatory approval and production is a separate gate. | Phase 13: Preview + Demo deployment. Production only after owner authorization and Gate D. | Proposed | Owner (DEC-18) |
| C-10 | Supabase/Vercel plan limits | Vercel project is on Hobby plan; Supabase plan not confirmed. Requirements (backup, PITR, SLA NFR-02) may exceed plan capability. | Verify plan limits before claiming NFR-02/RPO/RTO; record as risk. | OPEN | Owner (DEC-19) |
| C-11 | Chain of custody overlap | Module 02 (Sample Management) and Module 16 (Digital CoC) both include custody. | Module 16 owns custody events; Module 02 links to it. | Proposed | Phase 5 | | Phase 6 finding: duplicate custody tables (chain_of_custody_events and custody_events) both exist. Merge decision OPEN. |
| C-12 | Source-document duplicate | ZIP contains Master Build Spec V1.1 twice (identical SHA-256). | Treat as one document; record duplicate. | Resolved | — |
| C-13 | Repository state | Mandatory prompt says the GitHub repo is empty; repo has 'Initial commit' with README.md only. | Build on existing repo; no re-initialization. | Resolved (G-01) | — |
| C-14 | Auth/RLS vs Auth Adapter | MBS requires Auth Adapter and no provider lock-in; prompt approves Supabase Auth/RLS. | Supabase Auth behind an adapter interface; RLS as DB defense-in-depth; business rules in server code (ADR in Phase 5). | Proposed | Phase 5 ADR |
| C-15 | AI provider not chosen | FR-050 and ADD-AI require a model/provider decision and data policy; none approved. | Demo uses synthetic docs only with a replaceable provider adapter; no real data sent. | OPEN | Owner (DEC-11) |
| C-16 | Digital signature legal meaning | FR-028/MBS 14 require meaningful e-signature; legal/regulatory equivalence is not decided. | Implement signature record (identity, meaning, time, record hash); no legal claim in Demo. | Accepted (MBS 0) | — |

## 3. Phase 4 additions (2026-12-27)

| ID | Type | Item | Action | Status | Owner decision |
|---|---|---|---|---|---|
| C-17 | Free-plan conflict | FR-047, NFR-12, AT-14, STD-23 need backup/restore; Supabase Free has no automated backups | Weekly self-export (synthetic data), storage place still to be named; no platform-restore claims | DECIDED — local storage; tool and runbook written (success path not yet run) | DEC-23 |
| C-18 | Free-plan conflict | NFR-02 99.5% availability; Free plans have no uptime SLA and pause on inactivity/limits | Record as target only; no availability claim | DECIDED | DEC-24 |
| C-19 | Free-plan conflict | Vercel Hobby Terms allow personal/non-commercial use only | Owner confirmed: Demo is not commercial | DECIDED | DEC-22 |
| C-20 | Free-plan limit | Supabase Free DB and file storage are small (about 500 MB DB, about 1 GB files; figures from third-party summaries, to re-verify) | Synthetic small data; upload limits in Phase 5 | OPEN | — |
| C-21 | Source conflict | Build stages B0–B10 (body) vs releases V0–V4 (Annex B) | Use B0–B10 for sequence; V0–V4 as labels | DECIDED | DEC-21 |
| C-22 | Verification gap | MFA on Supabase Free | Verified: TOTP included; phone MFA paid (excluded) | CLOSED | DEC-25 |
| CON-001..006 | Source conflicts (V1.1 §5) | Mapped in section 3 of MBS_V1.1_PHASE4_CONSOLIDATION_REPORT | Mapped | Mapped | see report |
| GAP-17 | Process | Standards body and completion package not fully read | Read in Phase 4: spec lines 226–1084 (sections 1–20, Annex C §0–5, catalogs); Annex D 1075–2161 read as headings and requirement lines. Annex C after §5 not verified. Annexes E/F (2162–4326) not read in detail. | CLOSED for Phase 4 | — |
| GAP-18 | Data | Page names: 167 in MBS 15.2 (165 unique) vs 173 PG rows | Reconciled: docs/PAGE_RECONCILIATION.csv. 164 matched; 1 Arabic/English pair (اختيار اللغة = Language Selection). 9 inventory rows are additions (Notifications, Import/Export, Security Settings, 3 Document pages, Language Selection, 'Batches' under stability, 'Report: Sample Intake' duplicate). Decide keep/merge in Phase 5. | CLOSED (reconciled); merge decisions Phase 5 | — |
| GAP-3C1-ANALYST-SCOPE | High | ANALYST must see only specifications linked to their tasks (PG-TST-SPECS, PG-SPEC-LIB, PG-SPEC-LIMITS). No spec-to-task link exists in the schema. Assessed in 3C-3 (DEC-77): `wf_spec_read_gate` returns false for ANALYST, and there is no direct table grant, so ANALYST reads no specifications. `test_assignments.spec_version_id` does not narrow these reads because the gate refuses before any row is read. Stays OPEN: fail-closed is kept. Closing needs an owner decision to grant ANALYST some spec read and a link design. | Open (fail-closed; assessed 3C-3) |
| GAP-3C1-AUTH-APPROVER-READ | Medium | `wf_spec_read_gate` lets AUTH_APPROVER and LAB_DIRECTOR call the spec read RPCs. The approved page for PG-SPEC-EFFECTIVE does not list AUTH_APPROVER. The UI hides the page, but the API read is broader than the approved list. | Open. Owner decision needed on whether the API read gate should match each page. |
| GAP-3C1-AUTH-DELEGATION | Medium | PG-TST-SPEC-VERSIONS lets AUTH_APPROVER approve under delegation. `wf_approve_spec_version` allows QA_OFFICER only. Delegation is not modelled. | Open (before Wave 6 signoff). |
| GAP-3C1-REG-REFERENCES | Medium | No UI creates `regulatory_references` (0 rows live). The AT-16 approval success path cannot be click-tested without seeded references. The 3C-1 test covers the refusal path only. | Open |
| GAP-3C1-EFFECTIVE-EDIT | Low | Effective dates are set at version creation and cannot be edited. Overlap is checked at approval only. PG-SPEC-EFFECTIVE is read-only for now. | Open |
| GAP-3C3-RAW-BYTES | High | PG-LES-RAW registers metadata and the SHA-256 hash only. No file bytes are uploaded, and no storage bucket is used. A file upload path (bucket `sbdma-files`, size limit, format check, server-side hash) is not built. | UI states "metadata and hash only; file upload deferred" and has no file input. The API (`/api/v1/wf3/raw`) stores a key reference and hash via `wf_attach_raw_data`. | Open (deferred; needs owner decision on upload scope) |
| GAP-3C3-QC-WRITE | High | PG-LES-QC cannot record QC runs (no write function exists in the DB; `qc_runs` has a read function only). The page is read-only. The control-lot FK stays deferred (F6). | Read-only screen, with the deferral stated on the page. | Open (needs a cumulative migration with a ROLLBACK test before build) |
| GAP-3C3-DEVIATION-CAPTURE | High | PG-LES-DEVIATION has no capture form in 3C-3. The write function `wf_create_deviation` exists (0027) and the 3B POST route `/api/v1/wf3/deviations` is kept. The GET list (`wf_list_deviations`) is used by the page. | Read-only page, with the deferral stated on the page. | Open (form to build in a later station; no migration needed) |
| GAP-3C3-ELN-SIGN | Medium | ELN templates (`eln_templates`), entry signing, locking and amendments are not built. The ELN page is read-only, and steps are recorded by `wf_record_eln_step`. | Read-only screen, with the deferral stated on the page. | Open (needs owner decision on scope and a migration) |
