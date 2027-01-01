# 6A batch 1 evidence (0053 M20, 0054 M18, 0055 revoke)

- Migrations live: 20270101064725 wave6_6a_m20_offline_functions (0053), 20270101064752 wave6_6a_m18_ai_functions (0054), 20270101065520 wave6_6a_revoke_sod_anon (0055).
- 0053 and 0054 were applied live WITHOUT a dry run (deviation from the owner's dry-run-then-live rule; recorded in DEC-103 and WAVE6_6A_REPORT section 8).
- Full suite: tests/evidence/w6-6a/db_suites_batch1.json and db_suites_batch1.log (tools/run_db_suites.py).
  station5a 45/45 (S5A-41 audit_triggers=19, S5A-42 delete_guards=10: table-scoped counters, unchanged),
  station6a 31/31, station6a_m20_m18 17/17 (S6A-31..S6A-47), integrity_and_wave1 64/64 (T-DB-18 probe rewritten),
  rls 25/25, wave2 31/31, station2c 16/16, station2c2 4/4, station2c3 4/4, station2c4b 5/5, station3a 13/13,
  station3c1 16/16, station3c3 11/11, station3c2 7/7, station3c4 14/14, station3c5 14/14, w3close 5/5,
  station5b 14/14, station5c3 10/10, station4a 40/40, station4c2 15/15, oq_db_checks 36 PASS / 0 FAIL.
- Test-file fixes made during this run (recorded): integrity_tests.sql T-DB-18 probe cleanup moved from DELETE to rolled-back sub-block (DEC-09); station6a_m20_m18_tests.sql converted from DO block to s6a_m20_m18_case() + run_station6a_m20_m18_db_tests(), v_t4 declared.
- Residual check after the run: ai_retrieval_citations, sync_devices, sync_queue_items, ai_sources, ai_pdf_extractions, offline_policy_rules all 0 rows.
