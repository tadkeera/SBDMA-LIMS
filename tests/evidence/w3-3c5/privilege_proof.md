# Privilege proof (Station 3C-5, DEC-67)

Date: 2026-12-31 (sandbox clock). Live project: Supabase `fuibcbzujdhrbwrnkzxu`. Read-only queries.

## Scope, stated exactly
The owner directive (`عمل ممتاز ومنضب (17)`, `شكراً على الشفاف (2)`) names "33 wave-3 tables with zero direct privilege" and "units_of_measure as the only read exception (34 in total)".
The database does not match that count. The set below is the reproducible one:

- **29 tables touched by migrations 0027–0038 (wave 3)**: zero direct privilege for PUBLIC, anon, or authenticated. **Verified (S3C5-01).**
- **Baseline tables referenced by wave-3 migrations and kept as they are** (RLS-protected, predate wave 3): `samples`, `test_assignments`, `users` keep SELECT for authenticated.
- **`units_of_measure`**: SELECT for authenticated only, the F8 read exception (DEC-75). **Verified (S3C5-02).**

Total referenced public tables that exist: 33 (29 + 3 baseline + units). The owner's "33 wave-3" figure is 29 by this count. It cannot be reconciled from the repo, so this proof is not presented as the owner's 33-table proof. Owner confirmation of the set is requested (see WAVE3_3C5_REPORT).

## Query (per table, has_table_privilege)
For each of the 33 names: to_regclass exists; has_table_privilege for authenticated (SELECT, INSERT, UPDATE, DELETE) and anon (SELECT).
Result for the 29 wave-3 tables: all false.
Result for the baseline: samples SELECT=true; test_assignments SELECT=true; users SELECT=true; units_of_measure SELECT=true; all other privileges false.

## Machine check (station3c5_tests.sql, S3C5-01 and S3C5-02)
- S3C5-01: aclexplode over the 29 names, grantee PUBLIC (oid 0), anon, or authenticated: 0 grants.
- S3C5-02: units_of_measure grants to authenticated other than SELECT: 0.

## Not claimed
- Baseline DML grants on other baseline tables (predating wave 3, RLS-protected) are outside this proof and are not a wave-3 failure.
- This proof does not cover tables outside the wave-3 reference set.
