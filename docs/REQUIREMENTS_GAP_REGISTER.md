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
| GAP-3A-DIRECT-SELECT | High | Five Wave 1/2 tables are still directly readable by `authenticated` (`oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`), and `units_of_measure` is a documented reference exception. Source: DEC-75 (temporary exception). | Move dash/oos, dash/exec, dash/kpi and w1/options reads to `wf_*` functions, then revoke direct SELECT in a cumulative migration before Wave 3 closes. | Closed (DEC-88). Live check (`has_table_privilege`, 4C-1 session): `authenticated` and `anon` have no SELECT on `oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`. `units_of_measure` keeps `authenticated` SELECT as the documented reference exception. |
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
| GAP-3C1-ANALYST-SCOPE | High | ANALYST must see only specifications linked to their tasks (PG-TST-SPECS, PG-SPEC-LIB, PG-SPEC-LIMITS). No spec-to-task link exists in the schema. Assessed in 3C-3 (DEC-77): `wf_spec_read_gate` returns false for ANALYST, and there is no direct table grant, so ANALYST reads no specifications. `test_assignments.spec_version_id` does not narrow these reads because the gate refuses before any row is read. Stays OPEN: fail-closed is kept. Closing needs an owner decision to grant ANALYST some spec read and a link design. | Open, fail-closed (kept open by owner directive 18; DEC-78 kept) |
| GAP-3C1-AUTH-APPROVER-READ | Medium | `wf_spec_read_gate` lets AUTH_APPROVER and LAB_DIRECTOR call the spec read RPCs. The approved page for PG-SPEC-EFFECTIVE does not list AUTH_APPROVER. The UI hides the page, but the API read is broader than the approved list. | Open. Owner decision needed on whether the API read gate should match each page. |
| GAP-3C1-AUTH-DELEGATION | Medium | PG-TST-SPEC-VERSIONS lets AUTH_APPROVER approve under delegation. `wf_approve_spec_version` allows QA_OFFICER only. Delegation is not modelled. | Open (before Wave 6 signoff). |
| GAP-3C1-REG-REFERENCES | Medium | No UI creates `regulatory_references` (0 rows live). The AT-16 approval success path cannot be click-tested without seeded references. The 3C-1 test covers the refusal path only. | Open |
| GAP-3C1-EFFECTIVE-EDIT | Low | Effective dates are set at version creation and cannot be edited. Overlap is checked at approval only. PG-SPEC-EFFECTIVE is read-only for now. | Open |
| GAP-3C3-RAW-BYTES | High | PG-LES-RAW registers metadata and the SHA-256 hash only. No file bytes are uploaded, and no storage bucket is used. A file upload path (bucket `sbdma-files`, size limit, format check, server-side hash) is not built. | UI states "metadata and hash only; file upload deferred" and has no file input. The API (`/api/v1/wf3/raw`) stores a key reference and hash via `wf_attach_raw_data`. | Open (deferred; needs owner decision on upload scope) |
| GAP-3C3-QC-WRITE | High | PG-LES-QC cannot record QC runs (no write function exists in the DB; `qc_runs` has a read function only). The page is read-only. The control-lot FK stays deferred (F6). | Read-only screen, with the deferral stated on the page. | Open (needs a cumulative migration with a ROLLBACK test before build) |
| GAP-3C3-DEVIATION-CAPTURE | High | PG-LES-DEVIATION has no capture form in 3C-3. The write function `wf_create_deviation` exists (0027) and the 3B POST route `/api/v1/wf3/deviations` is kept. The GET list (`wf_list_deviations`) is used by the page. | Read-only page, with the deferral stated on the page. | Open (form to build in a later station; no migration needed) |
| GAP-3C3-ELN-SIGN | Medium | ELN templates (`eln_templates`), entry signing, locking and amendments are not built. The ELN page is read-only, and steps are recorded by `wf_record_eln_step`. | Read-only screen, with the deferral stated on the page. | Open (needs owner decision on scope and a migration) |
| GAP-3C4-LOT-READ-ROLES | High | The stock, lot and expiry pages give LAB_DIRECTOR, ANALYST and TECH_REVIEWER view access in the approved CSV, but the lot-list RPCs do not include those roles, so they see no lot data (DEC-79 item 2). | Logged in 3C-4. Not widened in 3C-5 (DEC-80). | Open, deferred (owner directive 18); fail-closed until lab confirmation (DEC-36) |
| GAP-3C5-STAB-ANALYST-SCOPE | High | The approved CSV lets ANALYST view studies, timepoints and schedule. The 0038 reads and 0030 writes keep ANALYST out of protocols, studies, timepoints, schedule, trends and reports, the same rule as GAP-3C1-ANALYST-SCOPE. | Fail-closed in 3C-5 (DEC-81 item 3). | Open, fail-closed (kept open by owner directive 18) |
| GAP-3C5-PROTOCOL-AUTH-APPROVER | Medium | The CSV allows AUTH_APPROVER to approve protocols by delegation. `wf_approve_stability_protocol` (0030) allows QA_OFFICER only. | Not changed. The page shows the approve form to QA_OFFICER only. | Open, deferred (owner directive 18) |
| GAP-3C5-BATCH-DEPOSIT | High | There is no RPC to record a batch deposit for stability (CSV: QA_OFFICER, DEPT_MANAGER, RECEPTION_OFFICER). PG-STB-BATCHES is read-only. | Logged. Not built. | Open, deferred (owner directive 18) |
| GAP-3C5-SCHEDULE-DUE-DATE | Medium | The schema has no due date for a timepoint. PG-STB-SCHEDULE lists scheduled points without calendar dates. | Logged (GAP-11). | Open, deferred (owner directive 18) |
| GAP-3C5-WF-REPORT-DEFECT | High | (Found and fixed in 3C-5.) `wf_stability_report` (0038) failed with 42702 for every existing study (variable/alias clash). | Fixed by unplanned migration 0039 (DEC-82). Regression S3C5-14. | Closed (0039 live; approved retroactively, DEC-82, directive 18) |
| GAP-SHARED-FROMDBERROR-23514 | Medium | The shared `fromDbError` helper maps Postgres CHECK violation 23514 to HTTP 500, not 422. The protocol study_type bug surfaced this way in 3C-5 run 1. The route was fixed (zod enum); the shared helper was not changed. | Logged, not fixed in 3C-5 (shared code, out of scope). | Closed (toApiError maps 23514 to 422 CHECK_VIOLATION; unit tests 4/4; directive 18) |
| GAP-3C5-TREND-CHART | Medium | PG-STB-TRENDS shows a provisional table of values by timepoint. The approved CSV asks for charts and a shelf-life estimate. | Table only. Chart and shelf-life estimate deferred (GAP-11, Wave 4). | Open |
| GAP-3C5-REPORT-EXPORT | Medium | PG-STB-REPORTS shows a provisional summary. There is no PDF or CSV export and no approval block. | CSV export for M14 screens built in 4C-3 (PROVISIONAL). PG-STB-REPORTS itself has no export. | Open |
| GAP-3C5-PRIV-SET | Medium | The owner count "33 wave-3 tables with zero direct privilege + units = 34" does not reproduce. The DB gives 29 wave-3 tables with zero grants, 3 baseline tables with SELECT (samples, test_assignments, users), and units_of_measure (SELECT, F8). | Proof scoped to the reproducible set (privilege_proof.md). Owner confirmation requested. | Closed (directive 18: 29 approved; 34 not reproducible, no 34-table proof) |
| GAP-3C5-AT07-BROWSER | Medium | AT-07 (OOS auto-open) browser proof. Not done in the first close; the approval and CoA blocks were proven in 4C-1 and 4C-2. | Closed by DEC-91. Browser test `web/tests/e2e/w4-close/at07-browser.spec.ts` (SIMULATED-W4CLOSE-AT07): FAIL via `/les/results`, OOS case opened, sample `OOS_Hold`, OOS register shows the case, 0 `/rest/v1/` requests. Evidence: `tests/evidence/w4-close/at07_browser.json`, `at07_db_check.json`. | Closed (DEC-91). AT-07 PASS. Observation for the owner: a second result can be entered on a sample already in `OOS_Hold` (run still Running), which opens a second OOS case (see WAVE4_CLOSE_REPORT §3.1). Owner to confirm that this is intended. |
| OQ-W3-ADMIN-VIEW | Medium | None of the 43 approved wave-3 pages lists SUPER_ADMIN in its roles, so the admin persona gets the Forbidden state on all 43 (page-role matrix, 43/43 rows pass against the registry). | Owner question. Registry not changed. | Closed as intended compliance behaviour (DEC-84, segregation of duties). Registry unchanged. |
| GAP-3C4-KNOWN-DEFECTS | Medium | 3C-4 known defects, items 1–9. Referenced in SESSION_HANDOFF but the list is not in the repo. Not re-verified. | Tracked gap. Owner to supply the list. Does not block Wave 4 (DEC-84). | Open |
| GAP-W4-ESIG-RECORD-HASH | High | `electronic_signatures` has no `record_hash` (DEC-13, AT-09 step 4). | Add in 4A. Hash input per WAVE4_PLAN §6.3. | Closed in 4A (DEC-85, 0040). record_hash SHA-256 by wf4_sign. Tests S4A-13, S4A-31. |
| GAP-W4-ESIG-REAUTH | High | DEC-16 MFA and re-authentication cannot be enforced in the DB today. `auth_event_id` alone is not proof. | Owner decision WAVE4_PLAN §6.3. | Partly closed in 4A (DEC-85): re-auth within 5 min and auth_aal enforced. MFA enforcement open (GAP-W4-MFA-DEMO-ENROLLMENT). |
| GAP-W4-CERT-VERIFY-TOKEN | High | `certificates` has no verification token; AT-12 QR check impossible. | Token hash column, shape per WAVE4_PLAN §6.2. | Closed in 4A (DEC-85, 0040). Token SHA-256 only, shown once. Tests S4A-20, S4A-21. |
| GAP-W4-CERT-TYPES | Low | `certificate_versions.issued` and `certificates.current_version` are `text`. Tables are empty. | Owner confirms a type change in 0040 (WAVE4_4A0_GAP_NOTE G4). | Closed in 4A (DEC-85, 0040). current_version integer; issued timestamptz. |
| GAP-W4-RESULT-REVIEW-SHAPE | High | `result_reviews.decision` has no CHECK; no review_type; no signature link; no unique rule per (result, review_type) (G5, G6, G9). | Add in 4A. | Closed in 4A (DEC-85, 0040). CHECKs, review_type, signature_id, result_version, partial unique index. Tests S4A-32, S4A-33. |
| GAP-W4-REVIEW-STATE | High | `test_results` has no review state. | Derive from `result_reviews` (recommended) or add a column. WAVE4_PLAN §6.4. | Closed in 4A (DEC-85). Derived from result_reviews. |
| GAP-W4-CERT-DIRECT-SELECT | Medium | `certificates` keeps baseline SELECT for `authenticated` (policy `certificates_read_view`, 0009). Bypasses `wf_*`. | Owner decision WAVE4_PLAN §6.6. | Closed in 4A (DEC-85, 0040, 0041). Revoked; direct web reads moved to RPCs. Test S4A-02. |
| GAP-W4-REVOKE-FIELDS | High | No revoke reason, revoked_by, or link to deviation/CAPA on certificates (G10). | Add in 4A. | Closed in 4A (DEC-85, 0040). Tests S4A-26, S4A-34. |
| GAP-W4-CORE-FUNCTIONS | High | No review, approval, signature, CoA issue/revoke/verify function exists; no sample transition to Under_Technical_Review, Under_QA_Review or CoA_Issued. | Build in 4A. Name CoA functions to avoid `wf_record_coa` / `wf_list_coa` (standard CoA documents). | DB closed in 4A (DEC-85). API (4B) and UI (4C) open. |
| GAP-W4-REPORT-RPC | Medium | No M14 report read RPCs exist (only `wf_stability_report`). | Build in 4A. Export formats per WAVE4_PLAN §6.7. | DB reads closed in 4A (10 functions). API and UI built in 4C-3 (CSV export, PROVISIONAL). PDF and XLSX open (GAP-W4-RPT-PDF-XLSX). SIMULATED-4C3. |
| GAP-W4-AT10-M15 | Medium | AT-10 needs PG-ADM-AUDIT and PG-RPT-AUDIT (M15, Wave 5). Wave 4 covers only the result lock and amendment. | Owner decision WAVE4_PLAN §6.8. | Decision DEC-85 §8: partial close in wave 4 (AT-10 PARTIAL). M15 pages open (wave 5). |
| GAP-W4-MFA-DEMO-ENROLLMENT | High | Demo accounts have no TOTP. require_mfa_aal2 is off, so aal2 is not enforced. | Enroll MFA for AUTH_APPROVER and QA_OFFICER and turn the control on before production (DEC-16). | Open (**pre-production blocker**, DEC-87; does not block 4C). |
| GAP-W4-AUTH-EVENT-ID | Low | electronic_signatures.auth_event_id stays null. Re-auth time and aal are stored instead. | Decide whether an auth event log is needed. | Open (decision) |
| GAP-W4-DELEGATION-MODEL | High | No delegation table. LAB_DIRECTOR and delegated approvers cannot approve (AT-09 scope). | Design delegation table and RPC in a later station. | Open |
| GAP-W4-REJECTED-QA-SEMANTICS | Medium | REJECTED_QA and RETURNED both move the sample to In_Testing. | Owner to confirm (DEC-85 §7.1). | Open (decision) |
| GAP-W4-COA-STORAGE | Medium | No private storage bucket decided for CoA PDFs. | Owner to decide bucket and access rule. | Open (**pre-production blocker**, DEC-87; does not block 4C). Saving the signed PDF to a private bucket is not built. |
| GAP-W4-RPT-PDF-XLSX | Medium | M14 PDF and XLSX exports deferred (owner decision 7). CSV is 4C-3. | Build after CSV. PDF and XLSX still open after 4C-3 (CSV only, DEC-89). | Open |
| GAP-W4-REPORT-DEPT-SCOPE | Medium | DEPT_MANAGER sees organisation-wide report counts. No department scope in the report reads. Productivity excluded for DEPT_MANAGER (DEC-89, built in 4C-3). | DEC-89: stays OPEN/DEFERRED. Department scope is not built in 4C-3; no 0040 change. | Open (DEFERRED, DEC-89) |
| GAP-W4-RESULT-FIXTURE-DELETE | Low | integrity_tests deletes TEST-F1 result fixtures. DELETE on test_results is not blocked (DEC-09 debt). UPDATE is blocked. | Move fixtures to SIMULATED tag and block DELETE in a later station. | Open (**pre-production blocker**, DEC-87). |
| GAP-W4-EXEC-CERT-ROLE | Low | Certificates module now answers only for six roles. Other roles with view permission see an error state (no certificate rows exist yet). | 4C-1 matrix: the module shows its load error for SUPER_ADMIN, ANALYST, TRAINING_COORDINATOR and TECH_REVIEWER in both locales. QA_OFFICER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR and DEPT_MANAGER see the rows (none exist yet). Owner to confirm the role list. | Closed (DEC-88). Owner directive 22 confirmed the six certificate roles (AUTH_APPROVER, QA_OFFICER, LAB_DIRECTOR, DEPT_MANAGER, AUDITOR, RECEPTION_OFFICER). 4C-2 excluded roles get the standard Forbidden state (`tests/evidence/w4-4c2/role_matrix_4c2.json`, 100 rows, 0 mismatches). |
| GAP-W4-UI-BROWSER | Medium | Exec dashboard and certificates module changed in 4A but not browser-tested. Smoke does not cover them. | 4C-1 browser role matrix (9 personas, ar and en, 126 page loads; `tests/evidence/w4-4c1/role_matrix_4c1.json`): `dash/exec` and the certificates module render. Found and fixed `GAP-W4-DASH-DEV-ROLE`. The certificates load error for four personas is recorded under `GAP-W4-EXEC-CERT-ROLE`. | Closed (4C-1, SIMULATED-4C1). |
| GAP-W4-MIGRATION-LEDGER | Low | supabase_migrations.schema_migrations not maintained for waves 3–4. | Owner to decide whether to backfill. | Open (decision) |
| GAP-W4-SIMULATED-4A | Low | SIMULATED-4A fixture rows remain from test runs (6 samples, 3 CoA certificates, 3 revoked versions, 18 e-signatures). | Owner may ask for cleanup (DEC-09). | Open (owner) |
| GAP-W4-TOKEN-ENTROPY | High | QR verification token has about 122 random bits (two `gen_random_uuid()` values), not 256. `pgcrypto` is not installed. `0040` comment still says 256. | Upgrade before production: `pgcrypto` `gen_random_bytes(32)` or server-side generation, new migration (`0040` stays unedited). | Open (**pre-production blocker**, DEC-86/DEC-87; does not block 4C). |
| GAP-W4-COA-QR-TOKEN | Medium | The verification key is returned once at issue and is not stored, so a regenerated PDF carries the QR to `/coa/verify` with no key unless the caller passes `?token=`. | Owner decision: keep one-time key, or store an encrypted copy in a private bucket (ties to GAP-W4-COA-STORAGE). | Open (decision). |
| GAP-W4-COA-PDF | Medium | PDF route built in 4B (`GET /api/v1/wf4/coa/{id}/pdf`, pdf-lib, QR, SHA-256, PROVISIONAL). Latin text only; regenerated per request. | Visual review in 4C-2. | Partly closed in 4B (DEC-86). |
| GAP-W4-PDF-ARABIC | Medium | Standard PDF fonts cannot render Arabic. The CoA PDF is in English. | Embed an Arabic-capable font (license check) and mirror labels. | Open. |
| GAP-W4-VERIFY-RATE-LIMIT | Medium | Verify limit is 30 requests per minute per client IP, in memory per serverless instance. Each instance counts alone. | Shared store (Postgres counter or KV) before production. | Open (**pre-production blocker**, DEC-87). In-memory limit per instance (partly closed in 4B, DEC-86). |
| GAP-W4-SMOKE-SERVICE-ROLE | Medium | Smoke check T-APP-17 narrowed to one server module (`lib/server/wf4.ts`) so the public verify route can use the service role (owner decision, DEC-86). | DEC-87 §1: service role only in `lib/server/wf4.ts`, which now starts with `import "server-only"` (package `server-only` 0.0.1, exact). Smoke T-APP-17 checks the import and that no file under `components/` imports the module. | Closed (DEC-87). |
| GAP-W4-AUTH-FLAKE | Medium | In one of three full HTTP runs, every request from one analyst session returned 401 UNAUTHENTICATED from the middle of the run. Not reproduced in two later runs or in a 100-second loop. Diagnostic added (auth/user and my_roles status codes). Not yet checked whether `callerFor` maps upstream errors to 401. | Investigate; check whether `callerFor` (shared plumbing, waves 1–3) can return 401 on upstream errors. | Open. |
| GAP-W4-CRED-EXPOSURE | High | During 4B, a diagnostic printed the first 60 characters of each line of `test_accounts_credentials.txt`, which exposed the sign-in passwords of 11 Wave 1 test accounts (SIMULATED data only) in session output. The file was not changed. | DEC-87 §2: no rotation now (DEC-80). Rule: no command may print any character of the credentials file or the token file; helper scripts read them silently (mode 600). Diagnostic output from 4B was not repeated in 4C-1. | Open (**pre-production blocker**, DEC-87; decision on rotation stays with the owner). |
| GAP-W4-REVIEW-INBOX | Medium | M11 review inbox read functions (PG-REV-INBOX, TECH, APPROVAL) are not in 4B. Review state is derived from `result_reviews`. | Done in 4C-1: migration `0043` (`wf_list_review_queue`, `wf_get_sample_review`), reads under `/api/v1/wf4/`, four M11 screens. Flow and role tests tagged `SIMULATED-4C1` (`tests/evidence/w4-4c1/`). | Closed (4C-1). |
| GAP-W4-CONTENT-HASH-SCOPE | Low | `wf_issue_coa_certificate` hashes the latest approved results. Its `content_hash` covers the result set, not the PDF bytes. | Decide with owner whether the PDF bytes need their own hash. | Open (decision). |
| GAP-W4-DASH-DEV-ROLE | Medium | `dash/exec` read `/api/v1/wf3/deviations` for every role allowed on the page. `wf_list_deviations` refuses AUTH_APPROVER, so that role saw a page-level error alert. Found by the 4C-1 browser check. | Fixed in 4C-1: the open-deviations card shows "—" with a note for roles outside the database rule. The database still decides on every request. | Closed (4C-1, SIMULATED-4C1 matrix). |
| GAP-W4-SHELL-H1 | Low | The W1 `Shell` renders the page title as `h1` and most pages repeat it, so each page has two `h1` elements (seen on all 4C-1 screens). Pre-existing in the shell from wave 1. | Owner to decide; fix in the shell in a later station. | Open. |
| GAP-W4-AMEND-REREVIEW | Low | After an AT-10 amendment (version 2) the sample returns to `Under_Technical_Review` (observed in 4C-1, `0040` logic). The amended value needs technical review again. | Owner to confirm this is the intended flow. | Closed (DEC-88). Owner directive 22 confirmed the return to `Under_Technical_Review` is intended GxP behaviour. 4C-2 AT-10 browser flow relies on it. |
| GAP-W4-REVIEW-EMPTY-STATE | Low | Empty states on the M11 screens exist in code but the 4C-1 browser tests do not trigger them (fixture queues are never empty). | Trigger in the 4C close test or accept with this note. | Open. |
| GAP-W5-PROD-BACKUP-RPO-RTO | High | Production RPO and RTO targets (`backup.rpo_rto_targets`, DEC-61) are not proven. The free plan has no automated backups or PITR (C-17). The 5A snapshot is PROVISIONAL and covers configuration only. | Before go-live: paid plan or external backup, and a real restore test. Not claimed in the free plan. | Open (pre-production gate). |
| GAP-W5-SNAPSHOT-SCOPE | Medium | The 5A logical snapshot covers configuration and reference tables only. The rehearsal checks sha256 and row parsing, not a restore into an isolated schema. Part of AT-14. | Add a restore into an isolated schema in 5C or in the Wave 5 close. AT-14 stays PARTIAL. | Open. |
| GAP-W5-LOGIN-FAILED-CAPTURE | Medium | Failed sign-ins are not recorded. `wf_record_login_event` runs only for a signed-in user. Part of PG-ADM-LOGINS. | Server-side login event path (5B or 5C). | Open, deferred to pre-production (DEC-95 §1.4). No anon function and no widened `service_role`. Cover through Auth Hooks or Supabase Auth logs before go-live. Open (pre-production gate). |
| GAP-W5-SESSION-END | Low | No sign-out path ends a `user_sessions` row, so sessions stay ACTIVE. | Add an end-session path in 5B or 5C. | Closed in 5B (DEC-95). Migration 0046 adds `wf_end_my_session` and `wf_end_user_session`. Route `POST /api/v1/wf5/sessions/end`. Test S5B-09/10/11/14 and HTTP SES-02 to SES-04. Closed. |
| GAP-W5-EXPORT-FILE | Medium | `wf_request_export` records a request only. No CSV or portability file is generated. Part of PG-RPT-AUDIT and PG-ADM-IMPORT. | Generate the file in 5B, with a SHA-256 and an audit row. | Closed for the audit path in 5B (DEC-95). `POST /api/v1/wf5/audit/export` returns a STD-21 CSV with PROVISIONAL in the file name. Export job recorded first. Portability file still open, in 5C or later. Partly closed. |
| GAP-W5-IMPORT-COMMIT | Medium | Import is dry run only (`wf_record_import_batch`). Commit needs a QA approval flow. | Design in 5B or 5C. | Dry run only in Wave 5 (DEC-95 §1.6). Regulated targets refused in the route (REGULATED_ENTITY_BLOCKED) and by `ck_import_blocks_regulated_records`. Commit needs a QA approval design. Open. |
| GAP-W5-USER-WRITES | Medium | PG-ADM-USERS is read only in 5A. Creating and deactivating users needs a design decision. | Owner decision, then 5B. | Decided (DEC-95 §1.3): PG-ADM-USERS stays read-only in Wave 5. Create and deactivate need Supabase Auth Admin or `service_role`, so they are a pre-production gate. Open (pre-production gate). |
| GAP-W5-ROLE-REVOKE-DELETE | Low | Revoking a role permission deletes the mapping row. Audited by `trg_w5_audit`. DEC-09 guards only the new tables. | Owner to confirm, or change to a flagged revoke row. | Decided (DEC-95 §1.2): hard delete of a `role_permissions` row is approved as an explicit exception for this link table only. Every grant and revoke is audited by `trg_w5_audit`. Closed as a decision. |
| GAP-W5-OLD-TABLES-DELETE-GUARD | Low | Existing admin tables (users, roles, permissions, documents, departments, sites, locations) still have no physical-delete guard (DEC-09). Only the 9 new tables have one. | Add the guard in a later station after checking existing test fixtures. | Open. |
| G-5A-06 AT-14 and AT-34 depend on M21 (Wave 6) | Medium | AT-14 and AT-34 stay PARTIAL until Wave 6. Dependency on `GAP-W5-PROD-BACKUP-RPO-RTO` (production RPO/RTO) and on M21 (PG-VAL-OQ). | Wave 6 (M21). | Open by decision (DEC-94 §2c, DEC-96 §1.3). |
| GAP-5C1-SESSION-NOT-RECORDED | Medium | Sign-in does not record a session. No application code calls `POST /api/v1/wf5/sessions/login`, so normal sign-ins create no ACTIVE `user_sessions` row, and PG-ADM-LOGINS end-session returns 409 `SESSION_NOT_ACTIVE` until one is recorded. Found in 5C-1 (D-5C1-6). | Owner decision, then wire the login event into the sign-in path (auth change). | Open. Pre-production blocker (DEC-97, D-5C1-6), with GAP-W5-LOGIN-FAILED-CAPTURE, GAP-W5-USER-WRITES and GAP-W4-MFA-DEMO-ENROLLMENT. |
| GAP-5C1-ROLE-NARROW | Medium | The 5B API accepts narrower roles than the plan for PG-ADM-MONITOR, PG-ADM-FLAGS, PG-ADM-SETTINGS, PG-SEC-SETTINGS, and PG-RPT-AUDIT (QA_OFFICER). 5C-1 narrowed the page gates to match the API (D-5C1-1, D-5C1-2). | Owner decides whether to widen the API (5B change) or keep the narrower gates. | Open. Gates kept narrow for Wave 5 (DEC-97, D-5C1-1..3). Revisit when the lab tests the screens. |
| GAP-5C1-SESSION-FLAKE | Low | In one matrix run the QA_OFFICER session was redirected to sign-in mid-run. Cause unknown. Not reproduced in the final run (120/120). The harness now re-signs in and records each case in `relogins`. | Investigate if it recurs. | Open, observed once. |
| GAP-5C1-USER-END-SESSION | Low | PG-ADM-LOGINS can end only the caller's own session. `wf_end_user_session` is in migration 0046 but has no route, so other users' sessions cannot be ended from the UI (D-5C1-4). | Owner decision (DEC-97): deferred to the pre-production auth hardening together with GAP-W5-USER-WRITES. | Open, deferred. |
| GAP-5C2-DOC-UPLOAD | Medium | The file itself is not uploaded to `sbdma-files`. The browser computes the SHA-256, and the version stores a text storage reference (`wf_create_document_version` takes `storage_key`). | Add the upload path (storage policy and a server route) in a later station, before production. | Open. |
| GAP-5C2-NEW-DOCUMENT | Medium | No route creates a new controlled document. PG-DOC-CONTROL can only create a new version of an existing document. | Owner decides the create path and its roles. | Open. |
| GAP-5C2-SELF-REVIEW | High | `wf_record_document_review` does not block an author from reviewing their own version. CSV says the author may not approve their own document. | Closed in 5C-3 (DEC-98): migration `0047` refuses the author with `SELF_REVIEW_FORBIDDEN` (403). Proved by DB tests S5C3-04/05 and browser flow (SIMULATED-5C3). | Closed. |
| GAP-5C2-TRAINCO-DOCLIST | Medium | `wf_list_documents` does not accept TRAINING_COORDINATOR, so that role cannot see PG-DOC-TRAINING in the UI (D-5C2-4). The API accepts its SOP assignment (201). | Closed in 5C-3 (DEC-98): `0047` adds the role to `wf_list_documents`, and the page gate and the training-mode versions read were updated. Proved by DB test S5C3-06 and browser flow and role matrix (SIMULATED-5C3). | Closed. |
| GAP-5C3-IMPORT-SAMPLES-DB | Medium | `ck_import_blocks_regulated_records` (0014) lists test_results, certificates, electronic_signatures, audit_events, custody_events and ai_policy_events, but not `samples`. The route refuses `samples` (REGULATED_TARGETS), so the database alone would accept a `samples` batch. | A later additive migration adds `samples` to the check (0014 cannot be edited). Owner approval needed. | **Closed in 6A** (`0048`, DEC-101). Live post-check: `samples` present in the check. DB test S6A-01 PASS. The API already refused `samples`. The import stays dry-run only (`GAP-W5-IMPORT-COMMIT`). |
| GAP-W6-DEC67-READS | High | DEC-67 conflict: `resource_status_snapshots` and `sync_devices` had direct SELECT for `authenticated`, and three screens read them directly (`dash/exec`, `dash/workload`, `auth/sessions`). | Revoke direct SELECT and repoint the screens to EXECUTE-only functions (owner choice, DEC-101). | **Closed in 6A** (`0048` and `0050`, DEC-101). Screens repointed in `7ce11ac`. DB tests S6A-02, S6A-03, S6A-18, S6A-19 and S6A-20 PASS. Not yet deployed (push pending at record time). |
| GAP-W6-EDITIONS-FK | High | `regulatory_editions.source_id` referenced `ai_sources(id)` (0001), so no regulatory edition could be created. | Owner decision (DEC-102): repoint to `regulatory_sources(id)`. | **Closed in 6A** (`0052`, live post-check `fk_target = regulatory_sources`). Tables were empty at apply time. |
| GAP-5C3-LAB-DIRECTOR-M24 | Low | The CSV lists LAB_DIRECTOR (view) for PG-ADM-DEPTS and PG-ADM-SITES, but the 0045 list functions do not accept LAB_DIRECTOR. The page gate follows the database (D-5C3-1). | Owner decides whether LAB_DIRECTOR gets read access (additive DB change). | Open, deferred. Fail-closed gate kept (DEC-99 §2), matching the `0045` list functions. Waits for lab confirmation (DEC-36). |
| GAP-5C3-DEPT-MANAGER-POSITIVE | Low | The manager-preservation path is covered by code and by a null-manager test only. The only demo department has no manager, so a positive browser test was not run. | Add the positive case when a department with a manager exists in a test fixture. | Open, low, deferred (DEC-99 §3). Accepted as a test gap. Demo data is not altered to force the case. |
| GAP-W5-MANIFEST-STATUS | Medium | `web/lib/page-manifest.json` shows 46/173 IMPLEMENTED. `web/lib/w1/pages.ts` registers 140 screens (the DEC-64 cumulative count). The 94 registered W1–W3 screens (W1 24, W2 34, W3 36) still carry `SPECIFIED (ID only)`. The tags were not updated in Waves 1–3. | Owner decides whether to retag the 94 screens with their station labels before Wave 6. | Open (owner decision, DEC-99 §5). Manifest values are not changed by the close. Evidence: `tests/evidence/w5-close/page_manifest_reconciliation.json`. |
| GAP-W5-0046-LOG | Low | The `0046` dry-run and live logs (`tests/evidence/w5-5b/migration_0046_*.log`) contain only `[]`, with no header or exit code. The `0044` and `0045` logs show only return values. The objects exist in the live schema (read-only check, 9 tables present). | Owner decides whether the thin logs are accepted. A re-run is not allowed in the close. | Open (owner decision). |
| GAP-5C2-USER-PICKER | Low | `wf_list_users` does not return user ids, so the SOP assignee is entered as a UUID. | Add an id-returning read (DB change) or a picker in a later station. | Open. |
| GAP-5C2-MY-ASSIGNMENTS | Low | CSV asks for the employee's own SOP assignments. No route or screen exists. | Add later with the training-record station. | Open. |
| GAP-5C2-WORKFLOW-WRITE | Low | PG-ADM-WORKFLOW is read only. Creating a workflow version has no route. The DB list is empty (0 definitions), so the screen shows the empty state. | Later station, with change control. | Open. |
| GAP-5C2-DOC-LABEL-SYNC | Low | Creating a version does not update `documents.version_label` or `documents.status`. The library list shows the document's own label, and the latest version is shown in the version list. | Owner decides whether the create function should sync the document row. | Open. |

## 4. Station 6C-1 gaps (2026-12-27, owner file 38, DEC-106)

Found while building the 12 M17/M18/M19 screens against the live 6B API. Each row is a named limitation shown on the page or in the role matrix (`docs/WAVE6_6C1_REPORT.md` §6–7). No gap is hidden.

| Gap ID | Priority | Gap | Action taken | Status |
| --- | --- | --- | --- | --- |
| GAP-6C1-01 | Medium | `/reg/sources`: the 6B API has no update or disable route for a source. Read is refused for AUTH_APPROVER and ANALYST (CSV allows both). The page shows the standard error state for those two roles. Write form shown to QA_OFFICER only (CSV). | Screen built. Add the update/disable route and the read roles in a later DB station (new migration, dry run first). | Partly closed (6D-FIX, DEC-109): read guard fixed in 0060. Edit and disable still open. |
| GAP-6C1-02 | Medium | `/reg/editions`: the editions read is refused for AUTH_APPROVER (CSV allows it). The page shows the standard error state. | Screen built. Owner decides whether AUTH_APPROVER reads editions (DB change in a later migration). | Closed (6D-FIX, DEC-109): AUTH_APPROVER can read editions (0060). |
| GAP-6C1-03 | Medium | `/reg/refs`: 6B has only POST for references. No list read, no link to specifications, no file preview or download. Only QA_OFFICER can record; other CSV roles see only the gap note. | Screen built (write form). Add a list route later. | Partly closed (6D-FIX, DEC-109): reference list added on PG-REG-REFS (GET route). Link to specifications, preview and download still open. |
| GAP-6C1-04 | Low | `/reg/license`: no licence update route and no expiry alerts in 6B. Read-only screen. | Screen built read-only. Add the update route with the licence station. | Open. |
| GAP-6C1-05 | Low | `/res/usage`: no read for bottleneck observations, no report export, no aggregated utilisation view. | Screen built with snapshots and alerts. Add the reads later. | Open. |
| GAP-6C1-06 | High | `/ai/chat`: `wf6_ai_ask` returns only status, message id and citation count, not the answer text. The chat cannot show the answer from the API, and there is no list of earlier sessions. | Screen built, shows the gap on the page. Owner decides whether the answer text is returned by a later DB function (new migration with dry run). | Closed for the answer text (6D-FIX, DEC-109): local deterministic answer (`DETERMINISTIC_LOCAL`), not saved, no external provider. Citation text not shown. |
| GAP-6C1-07 | Medium | `/ai/search`: no semantic or keyword search route and no snippet results with scores. | Screen built with the visible source list only. | Closed (6D-FIX, DEC-109): local deterministic search over visible sections on PG-AI-SEARCH (ACL applied). No snippet text. |
| GAP-6C1-08 | Low | `/ai/sources`: no document picker, no chunk or checksum view. The model registry is not served to ANALYST. | Screen built. Add picker and chunk view later. | Open. |
| GAP-6C1-09 | High | `/ai/pdf`: no file upload and no automatic extraction in 6B (JSON only via `wf6_ai_save_pdf_draft`). No page or confidence view per value. No SHA-256 path. | Screen built: values entered as JSON, saved as draft only. Add upload and extraction in a later station (no auto-save to structured tables). | Open. |
| GAP-6C1-10 | Low | `/ai/oos`: the summary is aggregated counts and states only. No per-sentence citation links and no working-note export. No OOS export route. | Screen built, advisory label shown. Add export later. | Open. |
| GAP-6C1-11 | Low | `/ai/insights`: aggregated only, no period or department filter, no links to source records. DEPT_MANAGER is allowed by the CSV but refused by the API (`wf6_ai_insights`), so that role sees the standard error state. | Screen built. Owner decides whether DEPT_MANAGER reads insights (DB change later). | DEFERRED (DEC-110): department-scoped insights after MVP. DEPT_MANAGER removed from the screen roles (pages.ts, nav.ts) to match the DB guard of wf6_ai_insights (LAB_DIRECTOR, QA_OFFICER, AUDITOR). |
| GAP-6C1-12 | Low | `/ai/feedback`: no per-user feedback read, no policy-event export, no period filter. Reading the logs is limited to QA_OFFICER, SUPER_ADMIN and AUDITOR. | Screen built. Add later. | Open. |

Also open (not a new gap): the 6B API has no OOS export route (GAP-6C1-10) and no update or disable route for regulatory sources (GAP-6C1-01).

---
## 5. Station 6C-2 gaps (2026-12-27, owner file 39, DEC-107)

Found while building the 8 M20 offline screens (`PG-OFF-*`) against the live 6B API. Each row is a named limitation shown on the page. Full list and evidence: `docs/WAVE6_6C2_REPORT.md` §8–9. **None fixed in 6C-2.** Status for all rows: Open. Owner triage is pending.

| Gap ID | Screen | Gap | Action taken | Status |
| --- | --- | --- | --- | --- |
| GAP-6C2-01 | QUEUE | No server batch sync route. | Shown as unavailable. | Open. |
| GAP-6C2-02 | QUEUE | No cancel before sync. | Shown as unavailable. | Open. |
| GAP-6C2-03 | STATUS | No all-devices read for SUPER_ADMIN, QA_OFFICER, AUDITOR (6B returns only the caller's devices). | Shown on the page. | Closed (6D-FIX, DEC-109): all-devices list for SUPER_ADMIN, QA_OFFICER and AUDITOR (PG-OFF-STATUS). |
| GAP-6C2-04 | CONFLICTS | No mandatory reason; no "resubmit as correction" option. | Shown on the page. | Open. |
| GAP-6C2-05 | HISTORY | No export, no period or user filter, no offline view of the last 20 events. | Shown on the page. | Open. |
| GAP-6C2-06 | DRAFTS | Live policy rule covers ANALYST (RECORD_NOTE) only; RECEPTION_OFFICER drafts refused `OFFLINE_POLICY_NOT_ALLOWED`. | Shown on the page. | Closed (6D-FIX, DEC-109): RECORD_NOTE policy rule for RECEPTION_OFFICER (0060). |
| GAP-6C2-07 | CACHE | No route returns assigned task data to cache. | Shown on the page. | Open. |
| GAP-6C2-08 | STATUS | No automatic wipe on sign-out; manual wipe only. | Shown on the page. | Partly closed (6D-FIX, DEC-109): IndexedDB cleared in this browser on sign-out. No server-side wipe. |
| GAP-6C2-09 | FAILED | Failure reason and trace code (STD-28) not joined to the item. | Shown on the page. | Open. |
| GAP-6C2-10 | FAILED | No dismissal of a permanently rejected item. | Shown as unavailable. | Open. |
| GAP-6C2-11 | POLICY | Save form shows for SUPER_ADMIN (CSV), but 6B writes are QA_OFFICER only, so SUPER_ADMIN is refused by the API. **Mismatch between CSV and DB. Owner triage needed.** | Shown on the page. | Closed (6D-FIX, DEC-109): save form hidden from SUPER_ADMIN; QA_OFFICER only, as the DB guard. |
| GAP-6C2-12 | POLICY | Role id shown, not role name. No per-rule change history. No Change Control route (AT-28). | Shown on the page. | Open. |
| GAP-6C2-13 | CACHE, POLICY | `max_age` is read as seconds. Owner must confirm the unit. | Shown on the page. | Closed (6D-FIX, DEC-109): max_age labelled in seconds on PG-OFF-CACHE and PG-OFF-POLICY. |
| GAP-6C2-14 | HISTORY | Gate refusal audit rows carry no device id, so the owner cannot see their own refused attempts (only SUPER_ADMIN, QA_OFFICER, AUDITOR see them). | Shown on the page. | Closed (6D-FIX, DEC-109): caller sees own refused attempts (0060). Browser check covers the page load only. |

---
## 6. Station 6C-3 gaps (2026-12-27, owner file 40, DEC-108)

Found while building the 13 validation screens (`PG-VAL-*`) against the live 6B validation API. Each row is a named limitation shown on the page. Full list: `docs/WAVE6_6C3_REPORT.md`. **None fixed in 6C-3** (owner rule). Status for all rows: Open.

| Gap ID | Screen | Gap | Action taken | Status |
| --- | --- | --- | --- | --- |
| GAP-6C3-01 | PROJECT | Closing a project (Validated or Archived) with the AT-27 and AT-29 gate checks is not served: no separate close route, and the status list on save does not run the gate checks. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-02 | URS | Editing a URS after approval is refused by the DB (DOCUMENT_APPROVED_IMMUTABLE), but there is no UI path tied to Change Control (AT-28). | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-03 | TRACE | The UI does not check the URS status before linking; accepting a link to an unapproved requirement is left to the DB and was not verified in this station. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-04 | DS | A design change after DS is frozen requires Change Control (AT-28): no UI link between editing an approved DS and a change request. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-05 | PROTOCOLS, OQ, PQ | Pre-execution approval of a protocol is not supported: test approval requires Pass or Fail. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-06 | RISK, TRACE | Attached FMEA detail (GAP-02) and the AT-27 rule for high-risk requirements (explicit OQ/PQ link) are not enforced in the UI; they appear as coverage gaps. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-07 | TRACE | Exporting the trace matrix (a file) is not served: no export route in the 6B API. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-08 | IQ | The IQ run does not check that the executor is the one authorized in the plan; the DB enforces roles and SoD at approval only (0059). | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-09 | OQ | AT-29 gate (no OQ close with a failed test or open deviation) is not enforced in the UI: no OQ close route; an open deviation is shown in the list only. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-10 | PQ | The OQ-before-PQ gate (AT-29, DEC-07) is not enforced in the UI: approval and execution are separate DB paths. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-11 | EVIDENCE | Evidence page limited to CSV-approved roles (SUPER_ADMIN, QA_OFFICER, LAB_DIRECTOR, AUDITOR); the DB also accepts test executors. Page not changed. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-12 | EVIDENCE | SHA-256 entered by hand, format checked on the server (64 hex); no binary upload and no server-side hashing in this station. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-13 | CHANGE | Recording implemented_at and closing a change is not served by the API; blocking a release without an approved change control (AT-28) is not enforced from this screen. | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-14 | SUMMARY | No VSR approval RPC exists. QA_SignOff stays empty (DEC-49); AT-14 and AT-34 stay PARTIAL. | Read-only badge "Pending Human QA Sign-Off". | Open. |
| GAP-6C3-15 | URS, FS, DS | Non-VSR document approval: DB (`wf6_val_document_approve`) accepts QA_OFFICER only; the CSV also lists AUTH_APPROVER and LAB_DIRECTOR. AUTH_APPROVER gets 403 FORBIDDEN_ROLE. **CSV vs DB mismatch. Owner triage needed.** | Shown on the page. | Closed (6D-FIX, DEC-109): QA_OFFICER, AUTH_APPROVER and LAB_DIRECTOR can approve URS, FS and DS (0060). Self-approval refused (SELF_APPROVAL_FORBIDDEN, 42501). Browser approval not run. |
| GAP-6C3-16 | PQ | PG-VAL-PQ is allowed to ANALYST, TECH_REVIEWER and AUTH_APPROVER (CSV), but the deviation list (`wf6_val_deviation_list`) accepts QA_OFFICER, SUPER_ADMIN, DEPT_MANAGER, LAB_DIRECTOR and AUDITOR only. Those roles see a could-not-load message in the deviations section. **CSV vs DB mismatch. Owner triage needed.** | Shown on the page. | Closed (6D-FIX, DEC-109): deviation list for ANALYST, TECH_REVIEWER and AUTH_APPROVER (0060). |
| GAP-6C3-17 | EVIDENCE | The available-files list (`documents`, wf5) does not accept LAB_DIRECTOR; only that section shows a could-not-load message; the evidence list works. **CSV vs DB mismatch. Owner triage needed.** | Shown on the page. | Closed (6D-FIX, DEC-109): files list for LAB_DIRECTOR via `/api/v1/wf6/validation/files` (0060). |
| GAP-6C3-PROTOCOL-DOCTYPE | PROTOCOLS, IQ, OQ, PQ | No separate protocol document type: `doc_type` accepts only URS, FS, DS, VSR (DEC-60). Protocols are managed as test cases with a `protocol_id`; the type was not widened (no new migration). | Shown on the page. | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |

Also open, not a gap row: `wf6_val_deviation_disposition` has no SoD check (noted in the 6C-3 report, for owner triage). `ActionPanel` `pathParam` is free text.


## 7. Consolidated status, Wave 6 close (DEC-110, station 6D-CLOSE)

Every gap row in sections 1–6 is listed once. The consolidated status was normalized mechanically from the register's status column. Rules: text containing "defer" → DEFERRED; "partly/partially/partial" or "pending" → PARTLY CLOSED; starts with "closed" → CLOSED, unless the text says "not shown", "no snippet", "still open" or "open" (→ PARTLY CLOSED) or needs owner confirmation (→ OPEN); "—" → NOT STATED; else OPEN. The raw status text is kept in the last column so each mapping can be checked. AT-14, AT-34 and independent acceptance stay PARTIAL under DEC-49 (acceptance criteria, not gaps).

| Gap ID | Section | Consolidated status | Register status (raw) |
| --- | --- | --- | --- |
| GAP-01 | 1. Gaps | **PARTLY CLOSED** | Partially closed — rows SPECIFIED; tests NOT EXECUTED; per-row test case authoring pending. |
| GAP-02 | 1. Gaps | **PARTLY CLOSED** | Closed structurally; UI pending |
| GAP-03 | 1. Gaps | **OPEN** | Phase 5 partly done |
| GAP-04 | 1. Gaps | **OPEN** | Phase 5 partly done |
| GAP-05 | 1. Gaps | **OPEN** | OPEN — policy approval needed (C-08). |
| GAP-06 | 1. Gaps | **PARTLY CLOSED** | Partially closed — tests not written or executed. |
| GAP-07 | 1. Gaps | **PARTLY CLOSED** | Partially closed — owner must confirm (STD-42). |
| GAP-08 | 1. Gaps | **CLOSED** | Closed for template; applied at each phase end. |
| GAP-09 | 1. Gaps | **OPEN** | OPEN — Phase 3. |
| GAP-10 | 1. Gaps | **CLOSED** | CLOSED 2026-12-28. Owner-approved page specification for all 173 pages (APPROVED_BY_OWNER, docs/PAGE_SPEC_M... |
| GAP-3A-DIRECT-SELECT | 1. Gaps | **CLOSED** | Closed (DEC-88). Live check (`has_table_privilege`, 4C-1 session): `authenticated` and `anon` have no SELEC... |
| GAP-11 | 1. Gaps | **OPEN** | OPEN — Phase 5. |
| GAP-12 | 1. Gaps | **OPEN** | OPEN — UI tests Phase 7/11. |
| GAP-13 | 1. Gaps | **OPEN** | Design done; proof open |
| GAP-14 | 1. Gaps | **OPEN** | Closed by decision proposal — owner confirm. |
| GAP-15 | 1. Gaps | **OPEN** | OPEN — Phase 5 RBAC matrix. |
| GAP-16 | 1. Gaps | **PARTLY CLOSED** | Partly closed (Phase 6) |
| GAP-17 | 3. Phase 4 additions | **NOT STATED** | — |
| GAP-18 | 3. Phase 4 additions | **NOT STATED** | — |
| GAP-3C1-ANALYST-SCOPE | 3. Phase 4 additions | **OPEN** | Open, fail-closed (kept open by owner directive 18; DEC-78 kept) |
| GAP-3C1-AUTH-APPROVER-READ | 3. Phase 4 additions | **OPEN** | Open. Owner decision needed on whether the API read gate should match each page. |
| GAP-3C1-AUTH-DELEGATION | 3. Phase 4 additions | **OPEN** | Open (before Wave 6 signoff). |
| GAP-3C1-REG-REFERENCES | 3. Phase 4 additions | **OPEN** | Open |
| GAP-3C1-EFFECTIVE-EDIT | 3. Phase 4 additions | **OPEN** | Open |
| GAP-3C3-RAW-BYTES | 3. Phase 4 additions | **DEFERRED** | Open (deferred; needs owner decision on upload scope) |
| GAP-3C3-QC-WRITE | 3. Phase 4 additions | **OPEN** | Open (needs a cumulative migration with a ROLLBACK test before build) |
| GAP-3C3-DEVIATION-CAPTURE | 3. Phase 4 additions | **OPEN** | Open (form to build in a later station; no migration needed) |
| GAP-3C3-ELN-SIGN | 3. Phase 4 additions | **OPEN** | Open (needs owner decision on scope and a migration) |
| GAP-3C4-LOT-READ-ROLES | 3. Phase 4 additions | **DEFERRED** | Open, deferred (owner directive 18); fail-closed until lab confirmation (DEC-36) |
| GAP-3C5-STAB-ANALYST-SCOPE | 3. Phase 4 additions | **OPEN** | Open, fail-closed (kept open by owner directive 18) |
| GAP-3C5-PROTOCOL-AUTH-APPROVER | 3. Phase 4 additions | **DEFERRED** | Open, deferred (owner directive 18) |
| GAP-3C5-BATCH-DEPOSIT | 3. Phase 4 additions | **DEFERRED** | Open, deferred (owner directive 18) |
| GAP-3C5-SCHEDULE-DUE-DATE | 3. Phase 4 additions | **DEFERRED** | Open, deferred (owner directive 18) |
| GAP-3C5-WF-REPORT-DEFECT | 3. Phase 4 additions | **CLOSED** | Closed (0039 live; approved retroactively, DEC-82, directive 18) |
| GAP-SHARED-FROMDBERROR-23514 | 3. Phase 4 additions | **CLOSED** | Closed (toApiError maps 23514 to 422 CHECK_VIOLATION; unit tests 4/4; directive 18) |
| GAP-3C5-TREND-CHART | 3. Phase 4 additions | **OPEN** | Open |
| GAP-3C5-REPORT-EXPORT | 3. Phase 4 additions | **OPEN** | Open |
| GAP-3C5-PRIV-SET | 3. Phase 4 additions | **CLOSED** | Closed (directive 18: 29 approved; 34 not reproducible, no 34-table proof) |
| GAP-3C5-AT07-BROWSER | 3. Phase 4 additions | **CLOSED** | Closed (DEC-91). AT-07 PASS. Observation for the owner: a second result can be entered on a sample already ... |
| GAP-3C4-KNOWN-DEFECTS | 3. Phase 4 additions | **OPEN** | Open |
| GAP-W4-ESIG-RECORD-HASH | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040). record_hash SHA-256 by wf4_sign. Tests S4A-13, S4A-31. |
| GAP-W4-ESIG-REAUTH | 3. Phase 4 additions | **PARTLY CLOSED** | Partly closed in 4A (DEC-85): re-auth within 5 min and auth_aal enforced. MFA enforcement open (GAP-W4-MFA-... |
| GAP-W4-CERT-VERIFY-TOKEN | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040). Token SHA-256 only, shown once. Tests S4A-20, S4A-21. |
| GAP-W4-CERT-TYPES | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040). current_version integer; issued timestamptz. |
| GAP-W4-RESULT-REVIEW-SHAPE | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040). CHECKs, review_type, signature_id, result_version, partial unique index. Tests... |
| GAP-W4-REVIEW-STATE | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85). Derived from result_reviews. |
| GAP-W4-CERT-DIRECT-SELECT | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040, 0041). Revoked; direct web reads moved to RPCs. Test S4A-02. |
| GAP-W4-REVOKE-FIELDS | 3. Phase 4 additions | **CLOSED** | Closed in 4A (DEC-85, 0040). Tests S4A-26, S4A-34. |
| GAP-W4-CORE-FUNCTIONS | 3. Phase 4 additions | **OPEN** | DB closed in 4A (DEC-85). API (4B) and UI (4C) open. |
| GAP-W4-REPORT-RPC | 3. Phase 4 additions | **OPEN** | DB reads closed in 4A (10 functions). API and UI built in 4C-3 (CSV export, PROVISIONAL). PDF and XLSX open... |
| GAP-W4-AT10-M15 | 3. Phase 4 additions | **OPEN** | Decision DEC-85 §8: partial close in wave 4 (AT-10 PARTIAL). M15 pages open (wave 5). |
| GAP-W4-MFA-DEMO-ENROLLMENT | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-87; does not block 4C). |
| GAP-W4-AUTH-EVENT-ID | 3. Phase 4 additions | **OPEN** | Open (decision) |
| GAP-W4-DELEGATION-MODEL | 3. Phase 4 additions | **OPEN** | Open |
| GAP-W4-REJECTED-QA-SEMANTICS | 3. Phase 4 additions | **OPEN** | Open (decision) |
| GAP-W4-COA-STORAGE | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-87; does not block 4C). Saving the signed PDF to a private bucket is ... |
| GAP-W4-RPT-PDF-XLSX | 3. Phase 4 additions | **OPEN** | Open |
| GAP-W4-REPORT-DEPT-SCOPE | 3. Phase 4 additions | **DEFERRED** | Open (DEFERRED, DEC-89) |
| GAP-W4-RESULT-FIXTURE-DELETE | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-87). |
| GAP-W4-EXEC-CERT-ROLE | 3. Phase 4 additions | **CLOSED** | Closed (DEC-88). Owner directive 22 confirmed the six certificate roles (AUTH_APPROVER, QA_OFFICER, LAB_DIR... |
| GAP-W4-UI-BROWSER | 3. Phase 4 additions | **CLOSED** | Closed (4C-1, SIMULATED-4C1). |
| GAP-W4-MIGRATION-LEDGER | 3. Phase 4 additions | **OPEN** | Open (decision) |
| GAP-W4-SIMULATED-4A | 3. Phase 4 additions | **OPEN** | Open (owner) |
| GAP-W4-TOKEN-ENTROPY | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-86/DEC-87; does not block 4C). |
| GAP-W4-COA-QR-TOKEN | 3. Phase 4 additions | **OPEN** | Open (decision). |
| GAP-W4-COA-PDF | 3. Phase 4 additions | **PARTLY CLOSED** | Partly closed in 4B (DEC-86). |
| GAP-W4-PDF-ARABIC | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-W4-VERIFY-RATE-LIMIT | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-87). In-memory limit per instance (partly closed in 4B, DEC-86). |
| GAP-W4-SMOKE-SERVICE-ROLE | 3. Phase 4 additions | **CLOSED** | Closed (DEC-87). |
| GAP-W4-AUTH-FLAKE | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-W4-CRED-EXPOSURE | 3. Phase 4 additions | **OPEN** | Open (**pre-production blocker**, DEC-87; decision on rotation stays with the owner). |
| GAP-W4-REVIEW-INBOX | 3. Phase 4 additions | **CLOSED** | Closed (4C-1). |
| GAP-W4-CONTENT-HASH-SCOPE | 3. Phase 4 additions | **OPEN** | Open (decision). |
| GAP-W4-DASH-DEV-ROLE | 3. Phase 4 additions | **CLOSED** | Closed (4C-1, SIMULATED-4C1 matrix). |
| GAP-W4-SHELL-H1 | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-W4-AMEND-REREVIEW | 3. Phase 4 additions | **CLOSED** | Closed (DEC-88). Owner directive 22 confirmed the return to `Under_Technical_Review` is intended GxP behavi... |
| GAP-W4-REVIEW-EMPTY-STATE | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-W5-PROD-BACKUP-RPO-RTO | 3. Phase 4 additions | **OPEN** | Open (pre-production gate). |
| GAP-W5-SNAPSHOT-SCOPE | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-W5-LOGIN-FAILED-CAPTURE | 3. Phase 4 additions | **DEFERRED** | Open, deferred to pre-production (DEC-95 §1.4). No anon function and no widened `service_role`. Cover throu... |
| GAP-W5-SESSION-END | 3. Phase 4 additions | **CLOSED** | Closed in 5B (DEC-95). Migration 0046 adds `wf_end_my_session` and `wf_end_user_session`. Route `POST /api/... |
| GAP-W5-EXPORT-FILE | 3. Phase 4 additions | **PARTLY CLOSED** | Closed for the audit path in 5B (DEC-95). `POST /api/v1/wf5/audit/export` returns a STD-21 CSV with PROVISI... |
| GAP-W5-IMPORT-COMMIT | 3. Phase 4 additions | **OPEN** | Dry run only in Wave 5 (DEC-95 §1.6). Regulated targets refused in the route (REGULATED_ENTITY_BLOCKED) and... |
| GAP-W5-USER-WRITES | 3. Phase 4 additions | **OPEN** | Decided (DEC-95 §1.3): PG-ADM-USERS stays read-only in Wave 5. Create and deactivate need Supabase Auth Adm... |
| GAP-W5-ROLE-REVOKE-DELETE | 3. Phase 4 additions | **OPEN** | Decided (DEC-95 §1.2): hard delete of a `role_permissions` row is approved as an explicit exception for thi... |
| GAP-W5-OLD-TABLES-DELETE-GUARD | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C1-SESSION-NOT-RECORDED | 3. Phase 4 additions | **OPEN** | Open. Pre-production blocker (DEC-97, D-5C1-6), with GAP-W5-LOGIN-FAILED-CAPTURE, GAP-W5-USER-WRITES and GA... |
| GAP-5C1-ROLE-NARROW | 3. Phase 4 additions | **OPEN** | Open. Gates kept narrow for Wave 5 (DEC-97, D-5C1-1..3). Revisit when the lab tests the screens. |
| GAP-5C1-SESSION-FLAKE | 3. Phase 4 additions | **OPEN** | Open, observed once. |
| GAP-5C1-USER-END-SESSION | 3. Phase 4 additions | **DEFERRED** | Open, deferred. |
| GAP-5C2-DOC-UPLOAD | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C2-NEW-DOCUMENT | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C2-SELF-REVIEW | 3. Phase 4 additions | **CLOSED** | Closed. |
| GAP-5C2-TRAINCO-DOCLIST | 3. Phase 4 additions | **CLOSED** | Closed. |
| GAP-5C3-IMPORT-SAMPLES-DB | 3. Phase 4 additions | **OPEN** | **Closed in 6A** (`0048`, DEC-101). Live post-check: `samples` present in the check. DB test S6A-01 PASS. T... |
| GAP-W6-DEC67-READS | 3. Phase 4 additions | **PARTLY CLOSED** | **Closed in 6A** (`0048` and `0050`, DEC-101). Screens repointed in `7ce11ac`. DB tests S6A-02, S6A-03, S6A... |
| GAP-W6-EDITIONS-FK | 3. Phase 4 additions | **OPEN** | **Closed in 6A** (`0052`, live post-check `fk_target = regulatory_sources`). Tables were empty at apply time. |
| GAP-5C3-LAB-DIRECTOR-M24 | 3. Phase 4 additions | **DEFERRED** | Open, deferred. Fail-closed gate kept (DEC-99 §2), matching the `0045` list functions. Waits for lab confir... |
| GAP-5C3-DEPT-MANAGER-POSITIVE | 3. Phase 4 additions | **DEFERRED** | Open, low, deferred (DEC-99 §3). Accepted as a test gap. Demo data is not altered to force the case. |
| GAP-W5-MANIFEST-STATUS | 3. Phase 4 additions | **OPEN** | Open (owner decision, DEC-99 §5). Manifest values are not changed by the close. Evidence: `tests/evidence/w... |
| GAP-W5-0046-LOG | 3. Phase 4 additions | **OPEN** | Open (owner decision). |
| GAP-5C2-USER-PICKER | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C2-MY-ASSIGNMENTS | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C2-WORKFLOW-WRITE | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-5C2-DOC-LABEL-SYNC | 3. Phase 4 additions | **OPEN** | Open. |
| GAP-6C1-01 | 4. Station 6C-1 gaps | **PARTLY CLOSED** | Partly closed (6D-FIX, DEC-109): read guard fixed in 0060. Edit and disable still open. |
| GAP-6C1-02 | 4. Station 6C-1 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): AUTH_APPROVER can read editions (0060). |
| GAP-6C1-03 | 4. Station 6C-1 gaps | **PARTLY CLOSED** | Partly closed (6D-FIX, DEC-109): reference list added on PG-REG-REFS (GET route). Link to specifications, p... |
| GAP-6C1-04 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C1-05 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C1-06 | 4. Station 6C-1 gaps | **PARTLY CLOSED** | Closed for the answer text (6D-FIX, DEC-109): local deterministic answer (`DETERMINISTIC_LOCAL`), not saved... |
| GAP-6C1-07 | 4. Station 6C-1 gaps | **PARTLY CLOSED** | Closed (6D-FIX, DEC-109): local deterministic search over visible sections on PG-AI-SEARCH (ACL applied). N... |
| GAP-6C1-08 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C1-09 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C1-10 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C1-11 | 4. Station 6C-1 gaps | **DEFERRED** | DEFERRED (DEC-110): department-scoped insights after MVP. DEPT_MANAGER removed from the screen roles (pages... |
| GAP-6C1-12 | 4. Station 6C-1 gaps | **OPEN** | Open. |
| GAP-6C2-01 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-02 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-03 | 5. Station 6C-2 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): all-devices list for SUPER_ADMIN, QA_OFFICER and AUDITOR (PG-OFF-STATUS). |
| GAP-6C2-04 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-05 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-06 | 5. Station 6C-2 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): RECORD_NOTE policy rule for RECEPTION_OFFICER (0060). |
| GAP-6C2-07 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-08 | 5. Station 6C-2 gaps | **PARTLY CLOSED** | Partly closed (6D-FIX, DEC-109): IndexedDB cleared in this browser on sign-out. No server-side wipe. |
| GAP-6C2-09 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-10 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-11 | 5. Station 6C-2 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): save form hidden from SUPER_ADMIN; QA_OFFICER only, as the DB guard. |
| GAP-6C2-12 | 5. Station 6C-2 gaps | **OPEN** | Open. |
| GAP-6C2-13 | 5. Station 6C-2 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): max_age labelled in seconds on PG-OFF-CACHE and PG-OFF-POLICY. |
| GAP-6C2-14 | 5. Station 6C-2 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): caller sees own refused attempts (0060). Browser check covers the page load only. |
| GAP-6C3-01 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-02 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-03 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-04 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-05 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-06 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-07 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-08 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-09 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-10 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-11 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-12 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-13 | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |
| GAP-6C3-14 | 6. Station 6C-3 gaps | **OPEN** | Open. |
| GAP-6C3-15 | 6. Station 6C-3 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): QA_OFFICER, AUTH_APPROVER and LAB_DIRECTOR can approve URS, FS and DS (0060). Sel... |
| GAP-6C3-16 | 6. Station 6C-3 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): deviation list for ANALYST, TECH_REVIEWER and AUTH_APPROVER (0060). |
| GAP-6C3-17 | 6. Station 6C-3 gaps | **CLOSED** | Closed (6D-FIX, DEC-109): files list for LAB_DIRECTOR via `/api/v1/wf6/validation/files` (0060). |
| GAP-6C3-PROTOCOL-DOCTYPE | 6. Station 6C-3 gaps | **DEFERRED** | DEFERRED (6D-FIX, DEC-109): outside the 6D-FIX scope. Not built in this station. |

**Counts:** CLOSED 32, DEFERRED 25, NOT STATED 2, OPEN 76, PARTLY CLOSED 14. Total 149.
