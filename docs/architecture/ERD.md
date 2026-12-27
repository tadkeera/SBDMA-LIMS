# SBDMA-LIMS — Entity Relationship Diagram (core subset)

Date: 2026-12-27 · Status: **PROPOSED for ERD review (Phase 5 gate B)**. This diagram shows the core chain from MBS V1.1 §10.2. It is not the full 52-entity model; the full list is in `DATA_DICTIONARY.md`. Extension entities (Readiness §5.1–5.7) attach to these core entities as described there.

```mermaid
erDiagram
  organizations ||--o{ sites : has
  sites ||--o{ departments : has
  requesters ||--o{ test_requests : submits
  test_requests ||--o{ samples : contains
  samples ||--o{ sample_containers : "held in"
  samples ||--o{ sample_aliquots : "split into"
  samples ||--o{ sample_movements : moves
  samples ||--o{ chain_of_custody_events : "custody of"
  products ||--o{ batches : produced_as
  manufacturers ||--o{ products : makes
  batches ||--o{ samples : "source of"
  products ||--o{ samples : "identifies"
  test_definitions ||--o{ test_methods : has
  test_methods ||--o{ method_versions : versions
  specifications ||--o{ specification_versions : versions
  specification_versions ||--o{ specification_limits : defines
  samples ||--o{ test_assignments : "tested by"
  test_definitions ||--o{ test_assignments : assigned
  method_versions ||--o{ test_assignments : "used in"
  specification_versions ||--o{ test_assignments : "judged against"
  instruments ||--o{ test_assignments : "run on"
  test_assignments ||--o{ test_runs : has
  test_runs ||--o{ test_results : produces
  test_results ||--o{ result_reviews : reviewed_by
  test_results ||--o{ oos_cases : "may open"
  oos_cases ||--o{ investigation_actions : has
  instruments ||--o{ instrument_calibrations : calibrated
  instruments ||--o{ instrument_maintenance : maintained
  reagents ||--o{ reagent_lots : has
  reference_standards ||--o{ standard_lots : has
  workflow_definitions ||--o{ workflow_instances : runs
  workflow_instances ||--o{ workflow_tasks : has
  workflow_instances ||--o{ electronic_signatures : "signed in"
  samples ||--o{ certificates : "certified by"
  certificates ||--o{ certificate_versions : versions
  documents ||--o{ validation_documents : "validated as"
  audit_events }o..o{ samples : "records changes to (reference only)"
```

## Reading notes
- **Scope:** `site_id` and `department_id` are added to operational tables (§10.3). Shown here only at organization/site/department level.
- **Append-only tables:** `audit_events`, `chain_of_custody_events`, `custody_events` (extension), `ai_policy_events`, `sync_audit_events`. They have no UPDATE or DELETE grants for application roles.
- **Test separation (§10.1):** test definition, method version, specification version, assignment, run and result are separate tables. Each result stores the method version and specification version actually used.
- **Result entry vs. review:** `test_results` (entry) and `result_reviews` (decision and signature) are separate.
- **Relationship notes from the source:** the many-to-many links between products, specifications and test methods are resolved by the link tables in Phase 6. Their names are proposals.
