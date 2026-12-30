# Wave 3 · Station 3C-3 (M10 lab execution) · Close report

Branch `staging/wave-3`. Owner files 14, 15 and "عمل ممتاز في ال". Brief: 10 M10 pages, all I/O through `/api/v1/`.

## 1. Status

**3C-3 is NOT closed as specified.** All 10 pages are built and routed. Two of them, RUN and RESULTS, plus STEPS and RAW-metadata, have working write forms. Five are read-only screens, with the deferral stated on the page. Several acceptance tests are PARTIAL, because the browser evidence does not cover them (section 3). Station 3C-2 has not been started.

| Batch | Scope | Pushed SHA | Vercel |
|---|---|---|---|
| 1 | PG-LES-MY-WORK, ASSIGNED, RUN, RESULTS, HISTORY; `/api/v1/wf3/runs`, `/runs/[id]/results` | `d4cd371` | READY (`dpl_ASdB4oBFpdn33MyAKpuvzZPBJtBQ`) |
| 2 | PG-LES-STEPS, ELN, RAW, QC, DEVIATION; `/wf3/eln/steps`, `/wf3/raw`, `/wf3/deviations` (GET added, 3B POST kept), `/runs/[id]/eln`, `/runs/[id]/documents`, `/runs/[id]/qc` | see the closing commit in `docs/SESSION_HANDOFF.md` | see handoff |

## 2. Pages

| Page | Route | Write in 3C-3 | Notes |
|---|---|---|---|
| PG-LES-MY-WORK | /les/my-work | none | own tasks |
| PG-LES-ASSIGNED | /les/assigned | none | own assignments |
| PG-LES-RUN | /les/run | start run; retest request | start-run 201 proven for AT-03 only |
| PG-LES-RESULTS | /les/results | result entry | form is scoped to the assignment's test and unit; unit select required |
| PG-LES-HISTORY | /les/history | none | |
| PG-LES-STEPS | /les/steps | record ELN step (`wf_record_eln_step`) | gated browser test |
| PG-LES-ELN | /les/eln | **none (read-only, deferred)** | ELN templates, signing and amendments are not built |
| PG-LES-RAW | /les/raw | register metadata and SHA-256 hash (`wf_attach_raw_data`) | **metadata and hash only; file upload deferred** (stated on the page; no file input) |
| PG-LES-QC | /les/qc | **none (read-only, deferred)** | no QC write function exists in the DB |
| PG-LES-DEVIATION | /les/deviation | **none (read-only, deferred)** | `wf_create_deviation` exists (0027) and the 3B POST route is kept; the 3C-3 page does not yet offer a capture form |

Arabic RTL and English LTR are tested. Loading states are present on all pages.

## 3. Acceptance tests (AT) status

| AT | Status | Evidence |
|---|---|---|
| AT-03 (start run, positive path) | **PASS** | Browser test "AT-03/AT-04: start run on own assignments" (gated): start-run 201 on own assignments. This covers AT-03 only. |
| AT-04 (refused start: out-of-service or expired instrument) | **PARTIAL** | No browser refusal test exists for an out-of-service or expired instrument. The 201 result does not prove it. The owner's rule is no invented production data. |
| AT-05 (refused start for another analyst's assignment) | **PARTIAL** | Test "AT-05: analyst cannot start a run on a foreign assignment" is **skipped** in both gated and ungated runs. Refusal for another analyst's assignment is BR-15, not all of AT-05. The unqualified-analyst (competency) refusal is not tested in the browser. |
| AT-06 (result entry, HALF_UP, owner-approved label) | **PASS** | Browser test: result entry returns HTTP 200 and shows the "owner-approved, not yet confirmed by the lab" label. DB display value `2.35` on the 4 results in section 7. |
| AT-07 (OOS on out-of-spec result) | **PARTIAL** | `wf_record_test_result` (0028) calls `wf_open_oos_case` when a BETWEEN-limit result is FAIL. **No browser test proved that an OOS case opens.** The browser tests do not enter an out-of-spec value. The OOS evidence is DB/API only until 3C-2 adds the OOS screens. |
| AT-08 (retest request with `{}` body) | **PASS** | Browser test "AT-08: retest request from the UI sends {}". The original run stays in history. |

## 4. Gates

| Gate | Result | Evidence |
|---|---|---|
| `tsc --noEmit` | exit 0 (after the deviation route fix) | `tsc_3c3_final.log` (in `/home/user/work`) |
| `next build` | exit 0; lists all 10 M10 pages and the wf3 routes | `tests/evidence/w3-3c3/next_build_final.log` |
| smoke | 33/33 passed | `tests/evidence/w3-3c3/smoke_batch2.json` |
| DB suites (`tools/run_db_suites.py`) | exit 0; no FAIL in any suite; **AT-33 `no_exposed_test_functions` = PASS (0 exposed)**; station3c3 11/11; oq_db_checks 36 PASS, 9 SKIPPED | `tests/evidence/w3-3c3/db_suites_run_batch2.json` (DB unchanged since 0034; the final app-only change does not touch the DB) |
| Playwright gated (`RUN_MUTATING_OQ=1 --config=playwright.3c3.config.ts`) | 16 passed, 1 skipped (AT-05 foreign assignment) | `tests/evidence/w3-3c3/e2e-results-gated.json`, `pw_gated.log` |
| Playwright ungated | 10 passed, 7 skipped (writes are gated) | `tests/evidence/w3-3c3/e2e-results-ungated.json`, `pw_ungated.log` |
| oq-api ungated | PASS 69, SKIPPED 34, PARTIAL 2, FAIL 0 | `tests/evidence/w3-3c3/oq-api-ungated.json` |
| oq-api gated | PASS 89, SKIPPED 20, PARTIAL 2, FAIL 0 | `tests/evidence/w3-3c3/oq-api-gated.json` |
| `tests/evidence/oq-latest/` | untouched (`git status` clean) | — |
| Secret scan | 0 hits (3 token values loaded; scan of tracked and untracked files) | — |
| Vercel READY for last SHA | see handoff | — |

**oq-api PARTIAL lines are stale:** the text "AT-03/04/05 remain PARTIAL until Wave 3 screens exist (3C)" is out of date, because the screens now exist. The real status is in section 3. Update the oq-api wording in a later station.

**Role checks:** the browser tests cover ANALYST on the analyst pages, and TRAINING_COORDINATOR refused on RESULTS and STEPS. The owner's "page-by-role" check is **not complete**. DEPT_MANAGER, TECH_REVIEWER, QA_OFFICER, AUDITOR, AUTH_APPROVER and LAB_DIRECTOR are not tested in the browser on the M10 screens. DB and API role gates are covered by the existing suites.

**Zero `/rest/v1/` requests:** the batch-2 browser test "AR RTL and EN LTR on the five batch-2 pages with zero /rest/v1 requests" covers the batch-2 pages. The batch-1 pages are not covered by that assertion.

## 5. Decisions and gaps

- **DEC-77** (`docs/PROJECT_DECISIONS.md`): `wf_spec_read_gate` kept as is. ANALYST reads no specifications.
- **GAP-3C1-ANALYST-SCOPE**: assessed and **kept OPEN** (fail-closed). `wf_spec_read_gate` returns false for ANALYST and there is no direct table grant. `test_assignments.spec_version_id` does not narrow reads, because the gate refuses first. Closing it needs an owner decision to grant ANALYST some spec read, and a link design.
- **GAP-3C3-RAW-BYTES** (High): metadata and hash only. No upload, no bucket, no server-side hash of the bytes.
- **GAP-3C3-QC-WRITE** (High): no QC write function in the DB. The page is read-only.
- **GAP-3C3-DEVIATION-CAPTURE** (High, corrected): the write function `wf_create_deviation` exists (0027) and the 3B POST route is kept. The 3C-3 page is read-only: no capture form yet. Analysts see no deviations in the browser test.
- **GAP-3C3-ELN-SIGN** (Medium): templates, signing, locking and amendments are not built. The page is read-only.

## 6. Procedural notes

1. `0033` was applied live before its ROLLBACK test. The owner accepted this. `0033` is not modified. `0034` had its full BEGIN…ROLLBACK test first, then live apply.
2. A `playwright test --list` run without `--config` wrote `tests/evidence/oq-latest/e2e-results.json`. It was restored from git before the first commit. All later Playwright runs use `--config=playwright.3c3.config.ts`.
3. The batch-2 deviation route was overwritten by mistake (it dropped the 3B POST). It was restored in this station from `d205428`, with the GET added beside it. All gates were re-run afterwards.
4. Batch-1 fixes came from the browser run: the results form was offering every test and unit, and the unit select was blank by default. Both are fixed in `d4cd371`.
5. The gated runs created real demo records. None were deleted (DEC-09). See section 7.

## 7. Demo-environment test traces (kept, not deleted, DEC-09)

Records created since **2026-12-30 23:00 UTC** by the gated Playwright and oq-api runs. The database has no `SIMULATED` tag on runs or results, so these are identified by time and by the test titles. Only the step and raw-metadata text carries the `SIMULATED-3C3` prefix. The oq-api gated run also created records (its documents are named `OQ-W2-…`). This is a window, not a per-test list.

**Test runs (22), all status `Running`:** timestamps UTC.

| Run ID | run_no | Created |
|---|---|---|
| 730fc97c-8260-4a9b-b7f1-2b9560ff061c | 1 | 23:17:35 |
| 4c9b4f2f-083c-47b9-a65e-aef9db53166e | 1 | 23:17:40 |
| 402e1047-bb93-40ee-997a-62d67f41b27a | 2 | 23:20:36 |
| a46f02bf-a2f6-4fc0-ac99-a0734587bb5b | 2 | 23:20:38 |
| 9b2dcc7b-0ccf-4ee9-b272-d467c07f3820 | 1 | 23:20:40 |
| ae98ffdb-fd01-4347-8b13-715921fdc0a8 | 3 | 23:22:36 |
| af725646-041a-4fb1-ac52-9ca8d5a659b9 | 3 | 23:22:39 |
| f8e312a8-125d-416e-a3bf-e3f48dbf814e | 2 | 23:22:41 |
| 31143b17-75b9-4409-a3b4-d25a4bcdf836 | 4 | 23:24:15 |
| 4de4e925-4ffd-4709-8973-b983b4dbbca2 | 4 | 23:24:17 |
| d450e630-55d4-4801-a43b-411770803614 | 3 | 23:24:19 |
| 570ca94c-481c-45c2-a606-1330c38a4f82 | 5 | 23:37:21 |
| 7090865a-abda-4ee4-b671-e91ea6d5ea52 | 5 | 23:37:23 |
| 1bb63f2c-b83d-478b-9427-5890ea1b6337 | 4 | 23:37:25 |
| 6aa08c31-5959-4ce6-9d1f-15df37007cce | 6 | 23:39:29 |
| 7ad43dff-dc1d-474f-857f-0ccc23a904f0 | 6 | 23:39:31 |
| 917cbd22-ee0e-42f9-b380-1525b8553f62 | 5 | 23:39:33 |
| 31427486-fe78-4eed-8324-7fbe2a1c701a | 12 | 23:43:37 |
| 1a71b603-488c-4bcc-8ffd-3ddaf13c36c1 | 7 | 23:48:13 |
| 599c88ef-88dd-44ac-aa26-0cb291d9836a | 7 | 23:48:15 |
| beb6c617-291a-4236-bfa4-e830e72b17ec | 6 | 23:48:17 |
| 8a494bf1-40a7-4375-a178-372d07143ff5 | 13 | 23:51:09 |

**Test results (4), display value `2.35` each:**

| Result ID | Run ID | Created |
|---|---|---|
| b34dab52-0762-409c-b3f5-4d5f72f4cb91 | 31143b17-75b9-4409-a3b4-d25a4bcdf836 | 23:24:40 |
| 66177565-4d7a-45f5-8141-76c0aeba9607 | 570ca94c-481c-45c2-a606-1330c38a4f82 | 23:37:46 |
| fa4a1446-6856-4c0e-960c-583c3ea19101 | 6aa08c31-5959-4ce6-9d1f-15df37007cce | 23:39:54 |
| ea0d0e48-5dd4-48f8-b792-357849f48889 | 1a71b603-488c-4bcc-8ffd-3ddaf13c36c1 | 23:48:37 |

**ELN steps (3), text `SIMULATED-3C3 step N`:** entry `bedc02bb-8f94-431d-8001-9f5cf42662af` step 89762 (23:38:00) and step 62367 (23:38:53); entry `03ed0bf2-2257-46a5-944c-86e1750a2fa4` step 65836 (23:47:36).

**Documents (7):** raw metadata `SIMULATED-3C3 raw metadata …`: `3caedeaa-4508-4f62-8d2c-9cae18ea31f1` (23:36:56), `bcfba2df-08a5-4f60-8662-1b69fd9dc3fa` (23:39:04), `18b8bd5c-8ad6-4a67-83d8-bbd604171230` (23:47:48). OQ fixtures `OQ-W2-20261230-2343 …` (`a25a588e-…`, `28f56d20-…`) and `OQ-W2-20261230-2350 …` (`a0109e58-…`, `ebf9a683-…`) come from the oq-api runs.

**Deviations:** 0 created.

## 8. Not done in this station

- QC write and ELN templates/signing (need a cumulative migration with a ROLLBACK test first).
- Deviation capture form on PG-LES-DEVIATION (the DB function exists).
- Raw-file upload (GAP-3C3-RAW-BYTES).
- Browser proof of OOS auto-open (AT-07) and of refusals (AT-04, AT-05).
- Page-by-role browser check for the six roles not tested.
- Station 3C-2 (M06 quality, and closing `GAP-3A-DIRECT-SELECT`). Not started, per DEC-74 and the owner's instruction.
