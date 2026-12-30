# Wave 2, Station 2B: domain services, /api/v1 routes, evidence upload, API checks. Report

Decision records: DEC-68 (2A, date corrected to 2026-12-30), DEC-69 (2B). Owner decision file: `عمل ممتاز ومنضبط.txt` (approves 2A, sets the 2B controls and stop).
Status: **complete for 2B. Not committed. Not pushed. Vercel not touched. 2C not started.** Stopped for owner review, as instructed.
Not a QA or lab sign-off (DEC-49). The QA sign-off register is left empty.

## 1. What changed

| Item | File / object | Result |
|---|---|---|
| Migration 0021 (additive) | `supabase/migrations/0021_wave2_services.sql` | Applied to the live database (HTTP 201). Re-applied from the file, so file and live match |
| Department scope on assignment | `w2_dept_scope_block()`, `wf_assign_test()` (re-created) | A DEPT_MANAGER scoped to a department may assign only that department's tests. Refusal `DEPT_SCOPE_MISMATCH` (403). Organization-scoped DEPT_MANAGER unchanged |
| M04 PG-DEPT-CONFIG | `wf_update_department()` | Name and manager only (the schema fields). Optimistic lock on `version`, reason required, audit row with old and new values |
| Evidence storage | policy `sbdma_evidence_insert_w2` (additive) | `calibration_cert/` for INSTRUMENT_OFFICER, `training_record/` for TRAINING_COORDINATOR, `sop/` for QA_OFFICER. The Wave 1 policy is unchanged |
| Read RPCs (no new SELECT grant) | `wf_list_spec_versions()`, `wf_list_method_versions()`, `wf_list_dosage_forms()`, `wf_list_test_definitions()` | Role-checked, `authenticated` EXECUTE only. T-DB-09 allow-list unchanged |
| Domain rules | `web/lib/domain/wave2.ts` | Refusal code to HTTP status and message. Evidence kinds (kind to role to folder). ISO country-code shape |
| Gate helper | `web/lib/server/api.ts` (`callGate`, `prepareRead`, `isoDate`, `isoDateTime`) | A refusal `{ok:false}` becomes 403, 409 or 422. Never 200 |
| `/api/v1` routes (18 new route files; 30 under `/api/v1` in total, 12 existed before 2B) | `web/app/api/v1/…` | See section 2 |
| BR-15 projection | `products` GET routes use `blindRecord` | ANALYST product rows carry no `manufacturer_id` |
| API checks | `web/tests/oq-api.mjs` (Wave 2 block) | 29 ungated Wave 2 checks; 10 gated checks |
| DB checks | `tests/db/wave2_tests.sql` | 31 checks (was 22): 9 new for 0021 (W2-S-A…F2, W2-L-A, W2-L-B). All roll back |
| DB runner | `tools/run_db_suites.py` | Runs the five DB suites and prints PASS and FAIL |

## 2. Routes

| Route | Method | Calls | Roles (DB decides) |
|---|---|---|---|
| `/api/v1/manufacturers` | GET, POST | `wf_list_manufacturers`, `wf_create_manufacturer` | GET: not ANALYST, not AI_SERVICE. POST: RECEPTION, DEPT_MANAGER, QA |
| `/api/v1/products` | GET, POST | direct select (RLS), `wf_create_product` | GET: blinded for ANALYST. POST: DEPT_MANAGER, QA |
| `/api/v1/products/{id}` | GET | direct select, blinded | as above |
| `/api/v1/dosage-forms` | GET, POST | `wf_list_dosage_forms`, `wf_create_dosage_form` | POST: QA, DEPT_MANAGER |
| `/api/v1/departments` | GET | direct select | view |
| `/api/v1/departments/{id}` | PATCH | `wf_update_department` | DEPT_MANAGER (own department), SUPER_ADMIN |
| `/api/v1/samples/{id}/assignments` | POST | `wf_assign_test` | DEPT_MANAGER (AT-03, AT-05) |
| `/api/v1/test-assignments/{id}/runs` | POST | `wf_start_test_run` | ANALYST on own assignment (AT-04, AT-05) |
| `/api/v1/method-versions` | GET | `wf_list_method_versions` | view, not AI_SERVICE |
| `/api/v1/specification-versions` | GET | `wf_list_spec_versions` | not ANALYST, not AI_SERVICE |
| `/api/v1/tests` | GET | `wf_list_test_definitions` | view, not AI_SERVICE |
| `/api/v1/instruments` | GET, POST | direct select, `wf_create_instrument` | POST: INSTRUMENT_OFFICER |
| `/api/v1/instruments/{id}/calibrations` | POST | `wf_record_calibration` | INSTRUMENT_OFFICER |
| `/api/v1/evidence` | POST (multipart) | storage upload, `wf_register_evidence` | per kind (section 4) |
| `/api/v1/competencies` | POST | `wf_record_competency` | TRAINING_COORDINATOR, DEPT_MANAGER, QA |
| `/api/v1/method-authorizations` | POST | `wf_request_method_auth` | TRAINING_COORDINATOR |
| `/api/v1/method-authorizations/{id}/decision` | POST | `wf_decide_method_auth` | QA, DEPT_MANAGER (four-eyes) |
| `/api/v1/instrument-authorizations` | POST | `wf_grant_instrument_auth` | INSTRUMENT_OFFICER (single step, GAP-W2-INST-AUTH-4EYES) |

Every write uses the caller's own session (anon key plus bearer token, or the signed-in cookie). The service-role key is not used by any route.

## 3. Refusal mapping (owner control: no 200 for `{ok:false}`)

| Status | Codes |
|---|---|
| 403 | `SELF_AUTHORIZATION`, `SELF_ASSESSMENT`, `FOUR_EYES`, `NOT_ASSIGNED_TO_CALLER`, `DEPT_SCOPE_MISMATCH`, plus `FORBIDDEN_ROLE` and `FORBIDDEN` from the database |
| 409 | `ALREADY_ASSIGNED`, `SAMPLE_NOT_ASSIGNABLE`, `SAMPLE_NOT_ASSIGNED_STATE`, `NOT_PENDING`, `VERSION_CONFLICT` |
| 422 | `SPEC_VERSION_NOT_APPROVED`, `METHOD_VERSION_NOT_EFFECTIVE`, `METHOD_NOT_FOR_TEST`, `USER_NOT_ACTIVE`, `COMPETENCY_NOT_CURRENT`, `METHOD_AUTH_MISSING`, `INSTRUMENT_AUTH_MISSING`, `INSTRUMENT_UNAVAILABLE`, `CALIBRATION_MISSING`, `CALIBRATION_FAILED`, `CALIBRATION_EXPIRED`, `MANAGER_NOT_ACTIVE`, `INSTRUMENT_NOT_FOUND` |

Each refusal writes its audit row before the response (the RPC returns normally, so the row is committed).

## 4. Evidence upload (M05 SOP, M07 calibration certificate, M13 training record)

- The route checks the caller's role for the kind before any upload (`FORBIDDEN_ROLE` 403, no object written).
- The server computes SHA-256 over the bytes. Allowed types: PDF, PNG, JPEG. Maximum 10 MB.
- The object goes under `evidence/<folder>/<uuid>-<name>`. The storage policy (0021) checks the folder and role. `wf_register_evidence` checks the role, the hash format and that the object exists.
- Known gap, as in Wave 1: if registration fails after the upload, the object stays in the bucket (no delete policy, DEC-09). Admin reconciliation is in the Wave 5 backlog.
- Known weak point: the Wave 1 insert policy still lets RECEPTION and QA write any `evidence/%` key. A QA upload to `evidence/calibration_cert/` passes storage and is then refused at registration, which leaves an orphan. The route pre-check prevents this for API calls. A direct client upload could still create one. Tightening the Wave 1 policy would change an approved Wave 1 control, so I have not done it. Listed for the owner (section 7).

## 5. Test matrix (live, 2026-12-30)

| Suite | Result |
|---|---|
| RLS (`rls_tests.sql`) | **25 / 25 PASS** |
| Integrity + Wave 1 (`integrity_tests.sql`) | **64 / 64 PASS** |
| Wave 2 (`wave2_tests.sql`) | **31 / 31 PASS** (22 from 2A, 9 new for 0021) |
| OQ DB checks (`oq_db_checks.sql`) | **35 PASS, 9 SKIPPED, 0 FAIL** |
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `npm run build` | **PASS** (all `/api/v1` routes listed) |
| Smoke (`tests/smoke.mjs`) | **25 / 26**. The one FAIL is T-APP-09, expected until 2C (section 6) |
| OQ API, ungated (`oq-api.mjs`) | **42 PASS, 0 FAIL, 31 SKIPPED** (the gated checks and the non-Wave 2 items) |
| OQ API, gated (`RUN_MUTATING_OQ=1`, prefix `OQ-W2-20261230-1515`) | **51 PASS, 0 FAIL, 22 SKIPPED** (non-Wave 2) |

Raw DB results: `tests/evidence/oq-latest/W2_STATION_2B_DB_RESULTS.json`.
Ungated API results: `tests/evidence/oq-latest/api-results.json`. Gated API results: `tests/evidence/oq-latest/w2-api-OQ-W2-20261230-1515.json`.

### Owner conditions for 2B

| Condition | Status |
|---|---|
| `{ok:false}` translated to 422, 409 or 403, not 200 | Met (section 3) |
| BR-15 in `oq-api.mjs`: ANALYST product responses carry no `manufacturer_id` | Met (`W2-br15-products-analyst`) |
| M04: edit only schema fields (name and manager); other fields logged as a gap | Met. Gap GAP-W2-DEPT-CONFIG-FIELDS |
| Department scope on assignment, with a negative test (other department refused, 403) | Met in the DB (W2-S-B, W2-S-C). Not run over HTTP (needs a department-scoped test account, see section 7) |
| Remaining write functions for the 34 pages, in 0021 | **Partly.** Batches, importers, training courses/matrix/expiry and the product-test matrix are not built (section 7) |
| Evidence upload bound to the entity, SHA-256 server-side | **Partly.** SHA-256 is server-side. The binding to an entity happens when a calibration or competency record references the document (section 7) |
| Exit: `oq-api.mjs` for AT-03, AT-04, AT-05 incl. 422, 409, 403 | Met (see section 6 for the case list) |
| Exit: RLS, Integrity + W1 + W2, OQ DB at 0 FAIL | Met |
| Stop after the 2B report, before 2C, before any push, no Vercel change | Met (this report) |

## 6. Wave 2 HTTP checks (`oq-api.mjs`)

Ungated (read-only, or refused before any write):

- AT-03: ANALYST refused to assign (403); anonymous refused (401); empty body (422); spec and method version lists (200, `SIM-W2-v1` Effective and approved, `SIM-W2-v2-DRAFT` not approved); test catalogue; dosage forms; department directory.
- AT-04: instrument states (`SIM-W2-OK-01` Active, `SIM-W2-EXP-01` Calibration_Expired); calibration without a certificate (422). The expired-calibration refusal (422) is gated only.
- AT-05: non-UUID run instrument (422); competency and method-authorization validation.
- DEC-68 positive and negative: ANALYST reads the assigned sample (200) and an unassigned sample (404).
- BR-15: ANALYST refused the manufacturer list (403 FORBIDDEN_ROLE). ANALYST product rows have no `manufacturer_id`.
- Department stale version (409 VERSION_CONFLICT, nothing written). Correlation id echoed on a refusal.

Gated (`RUN_MUTATING_OQ=1`). These write one refusal audit row each, or a SIMULATED record:

- AT-03: assign with a Draft spec version, 422 `SPEC_VERSION_NOT_APPROVED`. Assign an already-assigned test, 409 `ALREADY_ASSIGNED`.
- AT-04: ANALYST starts a run on the expired instrument, 422 `CALIBRATION_EXPIRED`. ANALYST starts a run on the valid instrument, 201 (creates one SIMULATED test run).
- AT-05: self-assessment, 403 `SELF_ASSESSMENT`. Self method-authorization, 403 `SELF_AUTHORIZATION`. Self instrument-authorization, 403 `SELF_AUTHORIZATION`.
- Evidence: INSTRUMENT_OFFICER uploads a calibration certificate, 201 (SHA-256 returned). INSTRUMENT_OFFICER refused for a training record, 403. TRAINING_COORDINATOR uploads a training record, 201.

### Gated run record (SIMULATED residue)

| Run | Prefix | Test run created | Documents created | Notes |
|---|---|---|---|---|
| 1 | `OQ-W2-20261230-1513` | `54857ec4-2b00-4712-984f-e6beead6e807` | `53afd338-e509-44a1-99a5-c58cc54843a4` (calibration), `72becff7-2146-4a2d-9e42-da1b674d04f9` (training) | The two AT-03 refusals did not run in this run. Their fixture lookups were silent nulls. Fixed (below) |
| 2 (final gated) | `OQ-W2-20261230-1515` | `f9fce407-85f2-4d5f-b880-5f5314429c2a` | `ec4bad8b-d03f-4425-b1b9-fcb9743f283a` (calibration), `d1641858-6509-4e7b-87ce-c2c90ffb91ee` (training) | All 10 gated checks ran. 0 FAIL |

Database counts after both runs: 2 SIMULATED test runs on `SMP-2026-00510`, 4 documents titled `OQ-W2-…`, 10 refusal audit rows (the DB tests roll back their own rows). Four PDFs are in the storage bucket under the `evidence/` folders. Nothing was deleted. These are SIMULATED and are the expected residue of gated checks.

Harness defect found and fixed during 2B: lookups for spec, method and test rows used a REST path that is denied, and the missing values made two gated checks skip silently. The lookups now use the role-checked RPCs, and a missing fixture value is a FAIL.

## 7. Open items and decisions for the owner

1. **Approved-test change (flagged): `W1-blind-analyst`.** It read `DEMO-S-0001`, which the analyst can no longer see since 0020 (DEC-68). It now reads the assigned SIMULATED sample `SMP-2026-00510`. The assertion (requester fields removed for ANALYST, present for admin) is unchanged. Needs owner approval.
2. **T-APP-09 (smoke)** still fails until 2C, as approved. The change (assigned sample visible, unassigned hidden) is recorded as a DEC-68 addendum in 2C.
3. **Not built in 2B:** batches (PG-PRD-BATCH), importers (PG-PRD-IMPORT), training courses, matrix and expiry (PG-TRN-COURSES, PG-TRN-MATRIX, PG-TRN-EXPIRY), and the product-test matrix (no table). These screens need RPCs before 2C can build them. Owner to decide: build them at the start of 2C, or defer them.
4. **GAP-W2-INST-AUTH-4EYES (open, accepted for Wave 2).** Instrument authorization is single-step. Closing it needs a schema change (a pending state, with `granted_by_user_id` nullable).
5. **GAP-W2-DEPT-CONFIG-FIELDS (open).** TAT, capacity and alert settings are not in the schema.
6. **Evidence binding (owner decision).** Binding is at the record level (`certificate_document_id`, `evidence_document_id`), not at upload. Binding at upload would add an entity id to the storage key and a check in `wf_register_evidence`. Confirm which is required.
7. **Wave 1 storage policy** still lets RECEPTION and QA write any `evidence/%` key (section 4). Tightening it changes an approved Wave 1 control, so it needs owner approval.
8. **Test accounts.** The department-scoped DEPT_MANAGER negative (403 over HTTP) needs a department-scoped account. The current DEPT_MANAGER accounts are organization-scoped. The DB test covers the rule. Owner to decide whether to add a SIMULATED account.
9. **Not run in 2B:** Playwright (2C). `oq_report.py` label change `PENDING_WAVE` (2C).

## 8. Files changed in 2B

- New: `supabase/migrations/0021_wave2_services.sql`; `tests/db/wave2_tests.sql` (2A, extended); `web/lib/domain/wave2.ts`; 18 route files under `web/app/api/v1/` (plus `tests/`; reconciled in 2C-4 to the 18 routes in section 2); `tools/run_db_suites.py`; `tests/evidence/oq-latest/W2_STATION_2B_DB_RESULTS.json`; `tests/evidence/oq-latest/w2-api-OQ-W2-20261230-1515.json`; `tests/evidence/oq-latest/w2-run-info-OQ-W2-20261230-1515.json`; this report.
- Changed: `web/lib/server/api.ts`; `web/tests/oq-api.mjs`; `docs/PROJECT_DECISIONS.md` (DEC-68 date corrected, DEC-69 added); `tests/evidence/oq-latest/W2_STATION_2A_REPORT.md` (session date corrected to 2026-12-30 per the owner's note).
- Generated by test runs (not hand-edited): `tests/evidence/oq-latest/api-results.json`; `web/tests/last-smoke.json`; `tests/evidence/oq-latest/w2-run-info.json`.
- Not changed: `tools/oq_report.py` (2C); `web/tests/smoke.mjs` (2C); `docs/REQUIREMENTS_TRACEABILITY.md` (2C); `web/AGENTS.md` (ignored, not committed).

## 9. Secret scan

Run on the changed and new files (`git status --porcelain`). No hits.

## 10. Stop

2B is complete on the live database and in the local build. Not committed, not pushed, Vercel not touched. Waiting for owner review of this report and decisions in section 7 before 2C.
