# 0038 verification (Station 3C-5, partial checkpoint)

- Migration: supabase/migrations/0038_wave3_3c5_stability_reads.sql (additive; 11 read functions; no tables or grants changed).
- Rehearsal (BEGIN/ROLLBACK via run_migration.py dry): passed, 0 remaining direct SELECT on revoked objects.
- Applied live: passed (run_migration.py apply, exit 0). Logs: rollback_0038_dry.log, apply_0038.log.
- Catalog: 11 functions present; authenticated EXECUTE = true; anon EXECUTE = false.
- Execution: all 11 functions run without SQL error as QA_OFFICER (demo.qa role lookup via user_roles). Empty results expected (0 protocols, 0 studies, 0 chambers).
- Not yet done: ANALYST and unauthenticated refusal tests (to go in tests/db/station3c5_tests.sql); no station3c5 suite yet; no PG-STB pages yet.

## Privilege scope (superseded: see privilege_proof.md, 29 wave-3 tables plus 4 baseline)
- No direct privilege for authenticated, anon, or PUBLIC on: calculation_versions, capa_actions, deviations, documents, eln_entries, eln_entry_steps, inventory_transactions, investigation_actions, oos_cases, qc_runs, quality_events, reagent_lots, reagents, reference_standards, regulatory_references, regulatory_spec_links, run_documents, specification_limits, specification_versions, specifications, stability_chambers, stability_conditions, stability_protocols, stability_studies, stability_timepoints, standard_lots, test_definitions, test_results, test_runs.
- Read-only SELECT granted to authenticated (baseline, RLS-protected, predates wave 3): samples, test_assignments, units_of_measure, users.
- The owner's "33 wave-3 + units = 34" count does not match the database (29 wave-3 + 3 baseline + units). See privilege_proof.md.
