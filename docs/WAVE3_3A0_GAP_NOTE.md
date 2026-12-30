# Wave 3 · Station 3A-0 · Schema gap note and stop-condition decision

Project: fuibcbzujdhrbwrnkzxu (read-only checks only, no DDL, no writes).
Branch: staging/wave-3. Scope: owner file 11, decision 4 (stop only on a missing core column or a blocking schema conflict).

## Evidence
- All 34 Wave 3 tables exist. RLS is on for all 34. Only 10 tables have policies, all SELECT-only to `authenticated`.
- Role codes (13) confirmed in `public.roles`: AI_SERVICE, ANALYST, AUDITOR, AUTH_APPROVER, DEPT_MANAGER, INSTRUMENT_OFFICER, INVENTORY_OFFICER, LAB_DIRECTOR, QA_OFFICER, RECEPTION_OFFICER, SUPER_ADMIN, TECH_REVIEWER, TRAINING_COORDINATOR.
- Helper functions exist: current_app_user_id(), wf_audit(text,text,text,jsonb,uuid), wf_require(text), wf_require_role(text[]), wf_has_role(text[]), w2_qualification_block_reason(uuid,uuid,uuid,uuid), w2_instrument_block_reason(uuid), w2_spec_version_block_reason(uuid).
- Columns needed by M06, M10, M08, M09 exist in test_results, test_runs, test_assignments, test_definitions (decimal_places, rounding_rule, spec_compare_mode), specification_limits (comparator, lower, upper, parameter, spec_version_id), reagent_lots, reagents, reference_standards, samples (batch_id), stability_protocols (protocol_code, approved_by_user_id, approved_at), stability_chambers, stability_conditions, stability_studies (protocol_uuid, batch_id), stability_timepoints (study_id, chamber_id, condition_uuid, actual_date).

## Gaps found and how each is handled (additive only)
| Gap | Effect | Handling | Blocking? |
|---|---|---|---|
| inventory_transactions has free-text item/lot_ref, no FK, no direction | Cannot enforce lot rules as-is | Add reagent_lot_id, standard_lot_id (FK), direction, reason with CHECKs. Ledger is empty, so constraints apply cleanly. Free-text columns kept. | No |
| standard_lots has no status column | Cannot block expired/quarantined lots | Add status with CHECK. Table is empty. | No |
| Reagent lot status vocabulary is "Quarantine" (not "Quarantined") | Naming only | Use the existing value | No |
| stability_studies.protocol_id and stability_timepoints.condition_id are text, unused | Dual column | Use protocol_uuid and condition_uuid. Legacy columns left in place, not dropped. | No |
| test_results has no display-value column | Cannot store rounded value | Add result_display_value and rounding_applied. Raw value stays in value_numeric. | No |
| test_runs has no retest fields | AT-08 cannot be stored | Add retest_of_run_id, retest_reason, retest_approved_by, retest_approved_at | No |
| specification_versions and test_definitions have no status column | Not needed by the approved minimum rules | Spec approval handled in 0027 design. Not added to test_definitions. | No |
| change_controls and electronic_signatures: no policies, no grants | Out of 43 pages (C-05) | No change. Service path only. | No |

## Stop-condition decision
No core column is missing. No blocking schema conflict was found. Every gap above has an additive fix, and the tables affected are empty.
**Decision: the stop condition does NOT trigger. Station 3A continues.**

## Process note
Migrations 0027 to 0030 were written to the workspace before this decision was recorded. This breaks the ordering rule. They are not applied to any database. This note records the decision, and each migration is re-checked against it before it is applied.
