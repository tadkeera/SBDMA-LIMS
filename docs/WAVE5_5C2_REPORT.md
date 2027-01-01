# Wave 5 · Station 5C-2 report (M22 document control, M23 workflow and inbox)

Status: **delivered, `PENDING_WAVE`**. `QA_SignOff` stays empty (DEC-49). Decision record: DEC-97. Stop point: 5C-3 is not started.
Source of scope: `docs/WAVE5_PLAN.md` (5C-2 = M22 4 screens + M23 2 screens) and `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`.

## 1. Screens (6, explicit)

| # | Page ID | Route | Module | Roles that see the screen (`web/lib/w1/pages.ts`) | Write controls (UI, the server decides) |
|---|---|---|---|---|---|
| 1 | PG-DOC-CONTROL | /doc/control | M22 | SUPER_ADMIN, QA_OFFICER, TECH_REVIEWER, AUDITOR | New version of an existing document: QA_OFFICER |
| 2 | PG-DOC-LIBRARY | /doc/library | M22 | SUPER_ADMIN, QA_OFFICER, TECH_REVIEWER, AUDITOR | None (read only; shows versions per document) |
| 3 | PG-DOC-REVIEW | /doc/review | M22 | SUPER_ADMIN, QA_OFFICER, TECH_REVIEWER, AUDITOR | Review REVIEWED or RETURNED: TECH_REVIEWER, QA_OFFICER |
| 4 | PG-DOC-TRAINING | /doc/training | M22 | SUPER_ADMIN, QA_OFFICER, AUDITOR (see D-5C2-4) | SOP assignment: QA_OFFICER (UI); TRAINING_COORDINATOR (API only) |
| 5 | PG-ADM-WORKFLOW | /adm/workflow | M23 | SUPER_ADMIN, QA_OFFICER, AUDITOR | None (read only) |
| 6 | PG-NOTIF-INBOX | /notif/inbox | M23 | every signed-in user (own items only) | Mark own unread item as read: any user with items |

Code: `web/app/[locale]/doc/{control,library,review,training}/page.tsx`, `web/app/[locale]/adm/workflow/page.tsx`, `web/app/[locale]/notif/inbox/page.tsx`; shared components `web/components/w5/DocWorkspace.tsx` (client, M22) and `web/components/w5/NotifInbox.tsx` (client, M23); `AdmScreen` gained an optional `writeRoles` prop (5C-1 behaviour unchanged). Registered in `web/lib/w1/pages.ts`, `web/lib/nav.ts` and `web/lib/page-manifest.json` (6 rows, status IMPLEMENTED). Every read and write goes to `/api/v1/wf5/`. No `/rest/v1/` call.

Each screen has ar (RTL) and en (LTR) text, and the loading, empty, error and Forbidden states from the shared components.

## 2. Database

- No migration in 5C-2. `0001`–`0046` are unchanged, and `0047` was not needed: every function the screens use exists in `0045` and `0046`.
- No new grants. No `service_role` outside `web/lib/server/wf4.ts` (`T-APP-17`, checked: 0 files).

## 3. Deviations and findings (owner decision in DEC-97)

- **D-5C2-1 (page roles narrowed to the database).** The CSV lists more roles for PG-DOC-CONTROL, LIBRARY and REVIEW (for example DEPT_MANAGER, LAB_DIRECTOR, AUTH_APPROVER), but the `0045` read functions accept only SUPER_ADMIN, QA_OFFICER, TECH_REVIEWER and AUDITOR. The UI does not promise the others (plan rule: do not show a role the server rejects).
- **D-5C2-2 (PG-DOC-LIBRARY).** The CSV gives view to ANALYST and others. `wf_list_documents` does not accept them. The library follows the database.
- **D-5C2-3 (PG-ADM-WORKFLOW).** The CSV gives LAB_DIRECTOR read access. `wf_list_workflow_definitions` does not accept it, so the screen follows the database. The definition list is empty in the demo (0 rows), so the empty state is what users see.
- **D-5C2-4 (TRAINING_COORDINATOR cannot see PG-DOC-TRAINING).** The screen needs the document list, and `wf_list_documents` does not accept TRAINING_COORDINATOR. The API still accepts that role's SOP assignment (`POST …/sop` returned 201 in the flow test). Owner decision needed: add the role to the list function (additive DB change) or keep the screen narrow (GAP-5C2-TRAINCO-DOCLIST).
- **Gaps opened in 5C-2** (details in `REQUIREMENTS_GAP_REGISTER.md`): GAP-5C2-DOC-UPLOAD (no file upload, SHA-256 in the browser, text storage reference), GAP-5C2-NEW-DOCUMENT (no create route for a new controlled document), GAP-5C2-SELF-REVIEW (High, no server check that an author cannot review their own version), GAP-5C2-TRAINCO-DOCLIST, GAP-5C2-USER-PICKER (`wf_list_users` returns no ids, so the SOP assignee is a UUID entry), GAP-5C2-MY-ASSIGNMENTS, GAP-5C2-WORKFLOW-WRITE, GAP-5C2-DOC-LABEL-SYNC (creating a version does not update `documents.version_label`).

## 4. Verification

Every browser record is tagged `SIMULATED-5C2`.

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` (includes the test files) | exit 0 | run before each build |
| `next build` (final, after the last app change) | exit 0; the six new routes are in the build output | `web/.next` build log `next_build_5c2_c.log` (outside the repo) |
| Port 3000 | killed by PID before the final build; 0 listeners; server restarted on the final build | — |
| Smoke | **33/33** | `tests/evidence/w5-5c2/smoke_5c2.log` |
| DB suites (`tools/run_db_suites.py`) | **0 FAIL**; AT-33 `no_exposed_test_functions` PASS; `derived_roles_no_approve_sign` PASS (AT-09, AT-33); oq_db_checks 36 PASS / 9 SKIPPED / 0 FAIL | `run_db_suites_5c2.json` |
| `oq-api` ungated | 69 PASS / 34 SKIPPED / 2 PARTIAL, **0 FAIL** | `oq_api_ungated.json` (written outside `oq-latest`) |
| `oq-api` gated (`RUN_MUTATING_OQ=1`) | 89 PASS / 20 SKIPPED / 2 PARTIAL, **0 FAIL** | `oq_api_gated.json` (outside `oq-latest`) |
| Playwright role matrix | **72/72** (6 screens × 6 personas × ar/en); zero `/rest/v1/`; relogins none | `role_matrix_5c2.json` |
| Playwright flow | **27/27**; zero `/rest/v1/`; relogins none | `flow_5c2.json` |
| Secret scan | 0 blocking hits; no file with hits | `secret_scan_5c2.txt` (work folder) |

Flow covered (`web/tests/e2e/w5-5c2/flow.spec.ts`):
1. QA_OFFICER creates a new version in PG-DOC-CONTROL. The browser SHA-256 equals the digest computed by the test. The version is stored with that hash.
2. The version is visible in PG-DOC-LIBRARY.
3. TECH_REVIEWER records REVIEWED in PG-DOC-REVIEW; the review is stored.
4. QA_OFFICER assigns an SOP reading to an active user in PG-DOC-TRAINING. TRAINING_COORDINATOR's assignment is accepted by the API (201).
5. Server refusals (403 `FORBIDDEN_ROLE`, with a valid body so that the role check is the reason): TECH_REVIEWER and AUDITOR and TRAINING_COORDINATOR cannot create a version; ANALYST and AUDITOR cannot record a review; TECH_REVIEWER cannot assign an SOP; ANALYST cannot read workflow definitions. No refused probe created a row.
6. PG-ADM-WORKFLOW readable for QA_OFFICER and AUDITOR.
7. PG-NOTIF-INBOX lists only one recipient's items for each persona. An owner marks an unread item as read (status confirmed `Read`). Marking an unknown id fails with 404.

## 5. SIMULATED-5C2 records (DEC-09: kept, not deleted)

Counted in the database after the final run (SELECT only):
- `document_versions`: **5** rows `SIM-5C2-<timestamp>` (reason "SIMULATED-5C2 flow test version"). Refused probes: 0 rows.
- `document_reviews`: **5** rows with comment "SIMULATED-5C2 review comment".
- `sop_assignments`: **8** rows with reason containing "SIMULATED-5C2" (assignee: the active test account `test.reception`).
- `notifications`: **4** rows of `demo.qa` changed from `Unread` to `Read` by the owner action (the flow marks one item per run; the rows carry no tag, so this is a count, not a tag).

## 6. AT status

- AT-10: PARTIAL until the unified Wave 5 close (browser and API parts PASS in 5C-1 and 5B).
- AT-13 and AT-33: PASS (derived roles and exposed test functions in the DB suites).
- AT-14 and AT-34: PARTIAL until Wave 6 (M21).
- Pre-production blockers kept open: GAP-W5-LOGIN-FAILED-CAPTURE, GAP-W5-USER-WRITES, GAP-W5-PROD-BACKUP-RPO-RTO (plus GAP-5C1-SESSION-NOT-RECORDED and GAP-5C2-SELF-REVIEW as new blockers from this station).

## 7. Delivery

- Commit: code, tests, evidence, and docs in one commit, pushed non-force to `origin/staging/wave-5`. `main` is not touched.
- Code commit `32be7a5`: Vercel preview `dpl_9digJqbkaR6oBRqp18wNwy56XYmY` is **READY**.
- Delivery record commit (this record): verified separately; its state is in `docs/SESSION_HANDOFF.md`.
- 5C-3 (M24 sites, departments, import) is **not** started. Waiting for owner review of this report.
