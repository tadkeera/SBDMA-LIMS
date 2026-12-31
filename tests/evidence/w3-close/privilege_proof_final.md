# Privilege proof, final (Wave 3 unified close, closes GAP-3C5-PRIV-SET)

Owner directive (2026-12-31, DEC-83 item 4). Live, read-only, run on the demo project. Query: `privilege_proof_final.sql`. Results: `privilege_proof_final_summary.json`, `privilege_proof_final_detail.json`.

## List A: wave-3 tables (29), zero direct grants

The 29 tables of the wave-3 set (migrations 0027–0038), all present in the live database.

| Check | Result |
|---|---|
| Tables in list A | 29 |
| Tables that exist | 29 |
| Direct grants to PUBLIC, `anon`, `authenticated` | **0** |

Covered by `tests/db/station3c5_tests.sql` S3C5-01 (label corrected from "33" to "29" in this pass, same check).

## List B: every public table with a direct grant to PUBLIC, anon or authenticated

| Check | Result |
|---|---|
| Tables with a direct grant to PUBLIC or anon | **0** |
| Tables with a direct grant to authenticated | **32** |
| Of those 32: privilege | **SELECT only** (no INSERT, UPDATE, DELETE, TRUNCATE) |
| Of those 32: RLS enabled | **32 of 32** |

The 32 tables are:

- **31 baseline tables** created in migration `0001` (predate wave 3, RLS-protected). Includes `samples`, `test_assignments`, `users`, and `batches`, `instruments`, `products`, `sites`, `departments`, `audit_events`, `workflow_*` and others. The list is in the detail file.
- **`units_of_measure`** (SELECT only, F8, DEC-75).

None of the 32 is in list A. None was created in 0027–0039.

## Conclusion

- Wave-3 tables: zero direct privilege for PUBLIC, anon and authenticated (list A).
- The only direct grants in the public schema are SELECT for authenticated on the baseline tables (RLS) and `units_of_measure`. This is list B, as the directive defines it.
- Wave-3 access goes through RPCs (SECURITY DEFINER, EXECUTE for authenticated). Those are covered by the RLS, privilege and AT-33 suites.

## Note on the owner's counts

The owner's "33 wave-3 tables" and "34-table list" do not reproduce. The repo's wave-3 set is 29 tables. Its public-schema grant set is 32 tables: 31 baseline and `units_of_measure`. The "34" appears in no repo document. This proof does not claim a 34-table result. The count is recorded here, and GAP-3C5-PRIV-SET is closed on the counts above.
