# Test ID mapping (2026-12-28)

**Formal owner approval (2026-12-28):** the owner approved this mapping as the official cross-reference for the database test numbering T-DB-23..29 and the referral corrections (for example T-DB-25 for the policy-exception test). The OQ master files remain unchanged. Owner approval is not a lab or QA sign-off.

Database integrity suite (`tests/db/integrity_tests.sql`), current IDs:

| ID | Test | Source |
|---|---|---|
| T-DB-01 .. T-DB-21 | Earlier integrity tests (unchanged) | Phases 6–8 |
| T-DB-22 | Custody events are append-only (AT-31) | Phase 9 |
| T-DB-23 | regulatory_sources rejects an invalid source_category | Release pack 0014 (was T-DB-22 in the pack) |
| T-DB-24 | validation_documents rejects an invalid doc_type | Release pack 0014 (was T-DB-23) |
| T-DB-25 | Policy exception cannot exempt BR11_SOD | Release pack 0014 (was T-DB-24) |
| T-DB-26 | Import batch cannot commit into a regulated entity (FR-048) | Release pack 0014 (was T-DB-25) |
| T-DB-27 | test_definitions rejects an unknown rounding_rule | Release pack 0014 (was T-DB-26) |
| T-DB-28 | Reference standard potency must be > 0 | Release pack 0014 (was T-DB-27) |
| T-DB-29 | RPO/RTO baseline present and RLS on the 11 new tables | Release pack 0014 (was T-DB-28) |

Reason: the release pack used T-DB-22..28, and T-DB-22 was already used by AT-31. The seven 0014 tests were moved to T-DB-23..29 and keep their order.

The OQ master CSV (`OQ_AT01_34_MASTER.csv`, `Automated_Hooks` column) was written against the earlier pack numbering. These hook IDs therefore map to the new IDs as follows:
- `T-DB-24` (policy exception, AT-28) → **T-DB-25**
- `T-DB-25` (import guard, AT-33) → **T-DB-26**
- `T-DB-28` (RPO/RTO and RLS, AT-13 and AT-14) → **T-DB-29**
- `T-DB-22` for AT-15/AT-16 (regulatory category) → **T-DB-23**

The master CSV is kept exactly as received (owner document). This mapping is the only place the change is recorded.
