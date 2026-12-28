# Column-Type Review Plan (Phase 6 condition 1)

Status: **APPROVED by owner, 2026-12-27** (DEC-33). Execution order approved (DEC-38): F1 first.

**Progress:**
- F1 structural step: DONE (migration 0008). `test_results.value` renamed to `value_text`; new `value_numeric numeric`; CHECK: exactly one is set. Guard refuses to run if rows exist. Tests T-DB-14..16 PASS. Rounding and significant figures: OPEN, lab input (LAB_REVIEW_REQUEST §B).
- F2 structural step: DONE (migration 0010). `ai_retrieval_citations.relevance_score` is `numeric(5,4)` with CHECK 0..1. Tests T-DB-17..18 PASS.
- F3 to F8: OPEN. F3 and F4 wait for the lab (LAB_REVIEW_REQUEST §C). F5 to F8 follow.
Scope: the live Demo database `SBDMA-LIMS` (migrations 0001–0007). Synthetic data only (DEC-07).

## 1. Baseline (measured on the live database, 2026-12-27)

| Measure | Value | Source query |
|---|---|---|
| Base tables | 95 (+1 view `chain_of_custody_events`) | information_schema.tables |
| Columns | 1,081 | information_schema.columns |
| `text` columns | 302 | data_type = text |
| `text` columns with enum-like names (status, *_type, *_code, category, level) | 65 | name pattern |
| `status` columns stored as free `text` (no CHECK list) | 29 tables | column_name = status |
| Numeric columns (`numeric`) | 8 | data_type |
| Timestamps (`timestamptz`) | 229 | *_at |
| Dates (`date`) | 6 | *_date / *_on |
| `*_id` columns that are not `uuid` (external or polymorphic references) | 14 | name pattern |

Spot checks on this date: dates are correct (`timestamptz` / `date`). Quantities and limits are numeric: `inventory_transactions.quantity`, `sample_aliquots.quantity`, `sample_containers.quantity`, `specification_limits.lower/upper`, `reference_standards.potency`, `resource_status_snapshots.utilization_pct`, `bottleneck_observations.queue_age`.

## 2. Findings (priority order)

| # | Finding | Why it matters | Proposed action |
|---|---|---|---|
| F1 (P1) | `test_results.value` is `text`. | A result value must be comparable against specification limits (BR-01, FR-xx result checks). Text breaks range checks and trending. | Split into `value_numeric numeric` + `value_text` (for `<LOQ`, `ND`, `Pass`). Add a CHECK that exactly one is set per result type. Decide with the lab: significant figures and rounding rules. |
| F2 (P1) | `ai_retrieval_citations.relevance_score` is `text`. | A score is a number in 0..1. | Change to `numeric(5,4)` with CHECK 0..1. |
| F3 (P1) | `test_definitions.result_type` and `validation_tests.expected_result` / `actual_result` are `text`. | `result_type` drives entry validation. | `result_type` → CHECK list from the MBS result types. Expected/actual stay text if the lab accepts free text; confirm with the owner. |
| F4 (P1) | 29 `status` columns are free text. | No state machine enforcement. MBS §15.4 defines the lifecycles (for example Sample Lifecycle). | For each table: take the list from the MBS workflow (§15.4) and add CHECK. Where the MBS does not define a list, record a gap and do not invent states. |
| F5 (P2) | 65 enum-like text columns in total. | Same risk as F4 for categories and types. | Classify each as: enum (CHECK), free text (keep, documented), or reference (FK). |
| F6 (P2) | 14 non-uuid `*_id` columns (polymorphic or external references). | No FK, so orphans are possible. | Keep as text with a `*_type` discriminator where one exists. Add a trigger or CHECK where feasible. Record each as an accepted limitation. |
| F7 (P3) | 8 numeric columns: confirm precision and scale. | Unbounded numeric can hide unit errors. | Set precision and scale per column from the lab's unit tables. |
| F8 (P3) | Units are not modelled as a type. | Values without units are ambiguous. | Confirm whether units are needed as columns or as a reference table (owner and lab decision). |

## 3. Method

1. For each table in the DATA_DICTIONARY, record: column, current type, MBS source field, proposed type, reason.
2. Work the findings in order F1 → F4, then F5 → F8.
3. For each change, write a migration `0008+`, keep it reversible, and run `tests/db/integrity_tests.sql` and `tests/db/rls_tests.sql`.
4. Add one integrity test per change (T-DB-xx) that proves the constraint rejects bad data and accepts good data.
5. Synthetic data only. Existing demo rows must still load after each change. If they do not, fix the demo seed, not the constraint.
6. Record each decision in `docs/PROJECT_DECISIONS.md` with the owner or lab confirmation.

## 4. Acceptance criteria

- F1, F2 and F3 are changed and tested. F3 structure: migration 0011 (DEC-42); values are demo proposals until the lab confirms. F4 partial: samples.status done (0012, DEC-43); other status columns are gaps (no MBS list). F5 classified (DEC-44): 80 columns, no CHECK added; list in F5_ENUM_CLASSIFICATION.csv; value lists needed from owner or lab. F4 is done for every table that has an MBS state list. Every table with no list has a recorded gap.
- The DATA_DICTIONARY lists the final type of every column.
- No column changes type without a migration, a test, and a decision record.
- Units and precision are decided for every numeric column (F7).

## 5. Owner and lab inputs needed

- Lab: result rounding and significant figures (F1); result types (F3); status lists where the MBS is silent (F4).
- Owner: decide whether validation expected/actual values stay as free text (F3).
- Owner: decide whether units become columns or a reference table (F8).

## 6. Out of scope for this plan

- Changing approved requirements (not allowed by DEC-02).
- Full data migration from any real lab system (not allowed: synthetic data only, DEC-07).

## Status update (2026-12-27)
- F5: classification done and owner approved (DEC-44). No CHECK added. Value lists needed from owner or lab for 73 columns.
- F6: classification done (DEC-45, `F6_ID_REFERENCES.csv`). Accepted limitations approved by owner (DEC-45).
- F7: partial (DEC-46, `F7_NUMERIC_PRECISION.csv`). 2 columns bounded; 9 wait for lab unit tables.
- F8: applied (DEC-47, migration 0013). Owner approved the approach; lab to confirm the unit list.

## Addendum (2026-12-28): migration 0014 status (DEC-57..61, owner-ratified, not lab-confirmed)
| Area | Applied in 0014 | Still open |
|---|---|---|
| F1 / F3 rounding | `test_definitions.rounding_rule` CHECK (HALF_UP, HALF_EVEN, TRUNCATE, CUSTOM_SOP); new `significant_figures` (1..12) and `spec_compare_mode` | Lab confirmation (DEC-36) |
| F4 status | 12 CHECK constraints on status columns (users, organizations, documents, instruments, reagent_lots, oos_cases.phase, capa_actions, change_controls, validation_projects, training_records, method_authorizations, stability_studies) | Other status columns without a value list (see DEC-43) |
| F5 | `regulatory_sources`: code/source_category normalized; old columns dropped after coalesce into code. `validation_documents`: doc_type normalized; old doc_type_* columns dropped | 73 columns still await value lists from the lab |
| F7 precision | 9 numeric columns set to bounded precision; non-negativity and bounds checks on bottleneck_observations.queue_age, reference_standards.potency, specification_limits | Units list (F8, lab item 7) |
| GAP-02 | 11 extension tables created (see DEC-59) | Write screens and workflows |
| NFR-12 | `system_settings.backup.rpo_rto_targets` (RPO 15 min, RTO 4 h, quarterly restore test) | Restore test and production gate (QA, lab) |

Test evidence: integrity 39/39 (T-DB-23..29 added for 0014; T-DB-22 stays AT-31), RLS 14/14, saved in tests/db/RESULTS_2026-12-28.txt.
