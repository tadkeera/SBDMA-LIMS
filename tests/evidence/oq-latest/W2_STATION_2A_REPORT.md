# Wave 2, Station 2A: database core. Report

Decision record: DEC-68 (`docs/PROJECT_DECISIONS.md`). Owner approval: `شكراً على الإغلا.txt`.
Status: **complete on the live database. Not committed. Not pushed.** This is not a QA or lab sign-off (DEC-49).

## 1. What changed

| Item | File / object | Result |
|---|---|---|
| Migration 0020 | `supabase/migrations/0020_wave2_core.sql` | Applied to the live database. Re-applied from the file, so file and live match |
| GAP-W1-ANALYST-SAMPLES-SCOPE | `analyst_can_see_sample()`; policies on samples, containers, aliquots, movements, evidence links, certificates, quality events, nonconformance links, test assignments, test runs, documents, products | Closed. Analyst sees an assigned sample, or a sample with a custody link to them |
| BR-15 (partial) | `manufacturers` (no SELECT grant), `wf_list_manufacturers()` | Analyst refused. QA reads. Link to manufacturer hidden only by the API projection (2B) |
| M05 / AT-03 | `wf_assign_test()` | Refuses non-Effective method, method of another test, unapproved spec, unqualified analyst. Audit row on each refusal |
| M10 gate / AT-04 | `wf_start_test_run()`, `w2_instrument_block_reason()` | Refuses expired or failed calibration. Audit row, no run row |
| M13 / AT-05 | `w2_qualification_block_reason()`, `wf_record_competency()`, `wf_request_method_auth()`, `wf_decide_method_auth()`, `wf_grant_instrument_auth()` | Competency and method/instrument authorization gates. Self-assessment and self-authorization refused. Four-eyes on method authorization |
| M07 | `wf_create_instrument()`, `wf_record_calibration()`, `wf_register_evidence()` | Calibration needs a CALIBRATION_CERT document. Evidence kind tied to role |
| M03 | `wf_create_manufacturer()`, `wf_create_product()`, `wf_create_dosage_form()` | Role-checked creates. Unknown dosage form refused |
| Schema | `test_runs.instrument_id` (nullable) | Added |
| Tests | `tests/db/wave2_tests.sql` (22 checks); `tests/db/rls_tests.sql` (T-RLS-03 and T-RLS-03b) | Wave 2 checks roll back. No residue (verified) |
| Fixture | `tools/seed_w2_fixture.py` (SIMULATED, idempotent) | Creates the SIMULATED sample, batch, method and spec versions, two instruments with certificates, competency, authorizations, and one assignment. Rerun verified: no change |

## 2. Test matrix (live database, 2026-12-30 session)

| Suite | Result | Note |
|---|---|---|
| RLS (`run_rls_tests` + `run_rls_tests_0017`) | **25 / 25 PASS** | Was 24. T-RLS-03b added. T-RLS-03 split (positive and negative) |
| Integrity (`integrity_tests.sql`) + Wave 1 (`wave1_tests.sql`) | **64 / 64 PASS** | T-DB-09 unchanged (40-table allow-list) |
| Wave 2 (`wave2_tests.sql`) | **22 / 22 PASS** | Every refusal checked for its code and audit row |
| OQ DB checks (`oq_db_checks.sql`) | **35 PASS, 9 SKIPPED, 0 FAIL** | AT-13 A and B both PASS |
| Grants | Verified | New write functions: `authenticated` EXECUTE only. `anon` and `PUBLIC`: none. `authenticated` has no direct write grant on the 15 relevant tables |

Raw results: `tests/evidence/oq-latest/W2_STATION_2A_DB_RESULTS.json`.

Not run in 2A: `web/tests/smoke.mjs`, `oq-api.mjs`, Playwright, `tsc`, `next build`. These need the Wave 2 routes and pages, so they run in 2B and 2C.

## 3. Known expected failure (recorded, not hidden)

- **T-APP-09 (smoke)** will fail until Station 2C. It expects the analyst to see `DEMO-S-0001`. That sample is not assigned to the analyst, so it is now correctly hidden. The owner's plan updates T-APP-09 in 2C (assigned sample visible, unassigned hidden). The change will be recorded as an addendum to DEC-68.

## 4. Decisions I made that the owner should see

1. **No change to T-DB-09 or the DEC-67 allow-list.** My first version granted SELECT on `manufacturers`. T-DB-09 then failed, because the table is outside the approved 40. I revoked the grant and used a role-checked RPC instead. No approved integrity test was edited.
2. **Refusals return `{ok:false, code}` instead of raising.** A raised exception would roll back the audit row. AT-04 requires refused start attempts to be audited. Authorization and validation failures still raise.
3. **Instrument authorization is single-step** (granted by INSTRUMENT_OFFICER, not the user). The schema has `granted_by_user_id NOT NULL`, so a pending state can't be stored. Method authorization keeps request-then-approve with four-eyes. This is weaker than the page spec for instruments, and is logged as an open item (section 5).
4. **Analyst scope applies to any user holding ANALYST**, including a user who also holds another role. This is the stricter direction, and matches the existing custody rule.
5. **Reference data is seeded directly.** No authoring RPC exists for test methods, specifications, batches or dosage forms yet. These belong to the Station 2B/2C pages, so the fixture writes them directly and tags them SIMULATED.

## 5. Open items carried forward (not blocking 2A)

- **M04 (4 pages):** `departments` has no configuration fields in the schema (site_id, code, name, manager_id). Needs an owner decision on what PG-DEPT-CONFIG may change.
- **Batches and importers (PG-PRD-BATCH, PG-PRD-IMPORT):** no RPC yet. 2B/2C.
- **Product-test matrix (PG-PRD-TEST-MATRIX):** no table yet. Assignment does not check it.
- **Specification to test link:** a specification version has no link to a test, so the spec check confirms approval only. Scope of the spec for the test is not checked.
- **Department scope on assignment:** the DEPT_MANAGER's scope_id is not checked against the test's department.
- **Training courses and records (PG-TRN-COURSES, PG-TRN-MATRIX, PG-TRN-EXPIRY):** no write RPC yet.
- **Instrument-authorization approval step** (see decision 3).
- **Blinding of coded samples (BR-15, full):** the product link must be hidden in the API projection (2B).
- **GAP-W1-UI-FORM-E2E:** still open. Closed in 2C.
- **oq_report.py label change** `SKIPPED (NOT_IN_DEMO)` to `PENDING_WAVE`: planned for 2C, with the report regenerated.

## 6. Next: Station 2B (API routes and server tests)

- `web/lib/domain/` services and `/api/v1/` routes for M03, M05, M07, M13 gates, validated with `zod`, session-bound.
- Evidence upload per kind, with server-side SHA-256 and the role rule above.
- The BR-15 projection: products returned to ANALYST without `manufacturer_id`.
- `oq-api.mjs` checks for AT-03, AT-04, AT-05 (expected 422, 409, 403).
- Owner's pre-approval: none needed for 2B beyond this plan.
