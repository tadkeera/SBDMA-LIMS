# SBDMA-LIMS — Project Execution Log

Last updated: 2026-12-27 (Asia/Aden)

## 1. Current status
| Item | Value |
|---|---|
| Current phase | **Phase 4 — Master Build Specification V1.1 consolidation: IN PROGRESS (consolidation report written; exit pending owner decisions DEC-21..25 and RBAC approval)** (owner approved start 2026-12-27; Phase 3 accepted by owner's approval of start of Phase 4) |
| Next phase | Phase 4 — Requirements/workflow specification. **Blocked until owner approves Phase 3 and decides OPEN items in section 6b.** |
| Owner approval | Phase 1: approved. Phase 2: approved ("موافق وابدأ المرحلة الثانية"). Phase 3: approved with start of Phase 4 ("نعم ابدأ مرحلة 4"). DEC-02, DEC-20 (incl. STD-42) confirmed; DEC-19: **free plans only** (Vercel Hobby, Supabase Free). |
| GitHub | `tadkeera/SBDMA-LIMS`, branch `main`. Phase 2 commit: see section 4 |
| Supabase | Project `SBDMA-LIMS` (ref `fuibcbzujdhrbwrnkzxu`). **No schema changes yet.** |
| Vercel | Project `sbdma-lims` (`prj_KR8b5HhohDtbtBXmakjKGGJ0HEb9`). Linked to GitHub main. **Auto-deployed commit 6b34b2c to production (state READY) — see R-05.** |
| Tests | NONE EXECUTED (no code yet) |
| Deployment | None (not authorized; no code to deploy) |

## 2. Phase history
| Phase | Name | Status | Stage exit report |
|---|---|---|---|
| 1 | Discovery & infrastructure audit | Complete (read-only; heading-level document read) | docs/PROJECT_DISCOVERY_REPORT.md |
| 2 | Requirements traceability | Conditional Pass (see report) | docs/stage-reports/PHASE2_EXIT_REPORT.md |
| 3 | Benchmarking & SENAITE analysis | Not started | — |
| 4–15 | Per prompt roadmap | Not started | — |

## 3. Phase 2 outputs (this commit)
- docs/REQUIREMENTS_TRACEABILITY.md — FR-001..050, BR-01..15, NFR-01..18, ADD x6, AT-01..34, 24 modules.
- docs/PAGE_INVENTORY.md — 173 Page IDs with routes (draft; atomic spec in Phase 7).
- docs/STANDARDS_APPLICABILITY_MATRIX.md — STD-01..43 (proposed; owner to confirm).
- docs/REQUIREMENTS_GAP_REGISTER.md — audit gaps GAP-01..16 and conflicts C-01..C-16.
- docs/PROJECT_DECISIONS.md — DEC-01..20.
- docs/STAGE_EXIT_REPORT_TEMPLATE.md and docs/stage-reports/PHASE2_EXIT_REPORT.md.
- .gitignore (secrets excluded).

## 4. Git checkpoints
| Phase | Commit | Note |
|---|---|---|
| Baseline | a63eecb | "Initial commit" (existing, README only) |
| 1 | (in phase 2 commit) | Discovery report + log |
| 2 | 6b34b2c | RTM and governance docs (pushed to origin/main) |

## 5. Source documents (from owner ZIP, 9 files + 2 uploads)
- Master Build Spec V1.0 (.docx) — preserved as Annex A in V1.1.
- Master Build Spec V1.1 (.docx) — governing spec. Duplicate `V1.1-1.docx` has identical SHA-256; treated as one.
- SRS & Database Architecture V1.0 (.docx) — Annex B.
- Requirements & Architecture Audit V1.0 (.docx) — GAP-01..16.
- Development Readiness & Completion Package V1.1 (.md) — ADD, PG, AT-15..34, STD matrix.
- Prompt LIMS.txt — vision, five reference systems.
- Professional Software Development Standard V2.0 (.txt) — standards 01–43.
- Arabic-named analysis plan (.txt, filename mis-encoded in ZIP) — identified by content.
- Uploads: MASTER AUTONOMOUS PROMPT, Execution Roadmap (خريطة تنفيذ SBD).
- Access token file (uploads). Used in-process only; **not stored in the repo**; **to be deleted when the system is complete** (owner instruction).

## 6. Owner decisions received (2026-12-27)
| ID | Decision |
|---|---|
| DEC-15 | Quality (CAPA, deviations, change control) under M06 extended scope |
| DEC-12 | Offline Demo: minimal scope (read-only cache, queued notes, sync queue + conflicts; no offline results/approval/CoA/admin changes) |
| DEC-11 | AI: synthetic documents only through a replaceable adapter; no real data to external AI |
| R-05 | Disable automatic production deployment on push. **Not yet done by agent:** Vercel API does not allow changing the production branch (`link` field rejected). Owner action required — see section 8 steps. |

## 6b. Blockers and OPEN owner decisions (still open)
| ID | Question | Recommended default |
|---|---|---|
| DEC-15 / C-05 | Where do CAPA, deviations, change control live? (no numbered module) | Under M06 extended scope |
| DEC-12 / C-08 | Offline scope in Demo: P2 vs minimal demo | Minimal demo: cache, queue, conflicts; no offline results/approval/CoA |
| DEC-11 / C-15 | AI provider and data policy | Synthetic docs only; provider behind adapter |
| DEC-19 / C-10 | Vercel is on Hobby; Supabase plan unknown. Verify limits before backup/RPO/SLA claims | Verify and report |
| DEC-02 / DEC-20 | Confirm MBS V1.1 as governing and STD applicability | Confirm |

Also: C-06/C-07 (training, ELN entities missing from 52-entity list) will be resolved in Phase 5, no decision needed now.

## 7. Known defects
None. No code exists yet.

## 8. Risks
- R-05: Vercel project is linked to `main` with automatic production deployments. Pushing Phase 2 created production deployment `dpl_5J6se6ZxKZ8NXq81fFdfCRdyozHv` (READY). This conflicts with DEC-18. Owner decided: disable auto-production. **Manual step (Vercel dashboard):** Project `sbdma-lims` → Settings → Git → Production Branch → set to a branch that is not used (e.g., `production`), so pushes to `main` create Preview deployments only; then confirm with a test push or by checking that new deployments show target = preview. Agent cannot change this via the available API. Until done, every push to `main` may publish to production.
- R-01: Full line-by-line reading of MBS Annex D (professional standards body) not done; standards evidence in Phase 3.
- R-02: NFR targets (2.5s, 99.5%) are preliminary; need measurement before acceptance.
- R-03: Public GitHub repo and public Vercel project metadata: no secrets may be committed (enforced by .gitignore; secret scan planned in Phase 13).
- R-04: Access token exposure in chat history. Owner to rotate tokens after the project is complete if they were shared outside a trusted channel.

## 9. Supabase health (read-only check after Phase 2 push)
All services ACTIVE_HEALTHY (auth, db, rest, storage, realtime, pooler, pg_bouncer). No migrations or data changes made.

## 10. Phase 3 outputs (2026-12-27)
- docs/REFERENCE_LIMS_BENCHMARK_REPORT.md — five reference LIMS (LabWare, SampleManager, LabVantage, STARLIMS, Sapio) from public vendor pages; claims marked as unverified; feature table; design questions.
- docs/SENAITE_REFERENCE_ANALYSIS.md — GPL-2.0 licensing (concepts only, no code copied); architecture (ZODB/Plone, not adopted); sample states, verification guards, instrument status, audit, LOQ/ULOQ concepts.
- docs/REFERENCE_ARCHITECTURE_DECISIONS.md — proposed ADR-R01…R08 (not approved; approved architecture unchanged).
- **Not done (deviation from plan):** REFERENCE_FEATURE_COMPARISON_MATRIX.md merged into the benchmark report; REFERENCE_UI_UX_GUIDELINES.md not written (no UI research performed) — carried to Phase 4.
- Thermo SampleManager: first URL failed; the official URL from the uploaded file was fetched. Agilent fetched in error, excluded.
- Tests: none (documentation only). No code, no schema changes, no deployment.

## 10b. R-05 evidence after Phase 3 push (2026-12-27)
Vercel production deployments created by pushes to `main` (all READY, target production): `b4caebf`, `17349f9`, `d34c81b`. Project setting read-only check: `productionBranch = main`, `createDeployments = disabled` (Git deployments flag reported disabled, yet production deployments were still created). **R-05 is still open. The owner must change the production branch in the dashboard.** Every push to `main` currently publishes to production.

## 10c. Phase 4 progress (2026-12-27)
- Owner answers: DEC-02 yes; DEC-20 yes (incl. STD-42); DEC-19 yes with the rule **free plans only; no paid action**.
- Phase 4 outputs so far: `docs/MBS_V1.1_PHASE4_CONSOLIDATION_REPORT.md`, `docs/MBS_V1.1_MASTER_REGISTER.csv` (generated by `tools/build_master_register.py`, counts asserted), gap register section 3 (C-17..C-22, GAP-17/18), decisions DEC-21..25.
- Source checks: duplicate copies identical except the build-stage table (C-21). Counts: FR 50, BR 15, NFR 18, AT 34, modules 24, roles 13, standards 43, WF 7, CON 6.
- Not yet read in full: completion package 226–550; standards body 1083–4326.
- No code, no schema changes, no deployments. No tests executed.
- Vercel check (read-only, 2026-12-27): production branch still `main`; new production deployment `dpl_6V3d…` created from commit 6ffd796. **R-05 still open.**

## 10d. Owner decisions received (2026-12-27)
- DEC-21 accepted: build sequence B0–B10; V0–V4 = release labels.
- DEC-22 confirmed: Demo is NOT commercial (Vercel Hobby use permitted under Terms §4 for this Demo; re-check if use changes).
- DEC-23 accepted: weekly self-export, synthetic data only, storage LOCAL (computer; phone copy optional). Tool `tools/backup_export.sh` and runbook `docs/BACKUP_RUNBOOK.md` written. Tests: missing-env and bad-URL failure paths pass; success path NOT executed (no DB password; no PostgreSQL server in sandbox).
- DEC-24 accepted: NFR-02 recorded as target only.
- DEC-16 accepted (MFA required for Super Admin, Authorized Approver, QA Officer). RBAC minimum matrix approved as Demo baseline (CON-002).
- Still open: DEC-25 (verify MFA on Supabase Free), reading of completion package 226–550 and standards body 1083–4326, Phase 4 gate E sign-off.
- Vercel R-05: still open. Production branch is `main`; every push to `main` created a production deployment (`dpl_6V3d…` from 6ffd796, `dpl_BkUs…` from cbca48d).

## 11. Next exact action
1. Owner reviews Phase 3 docs and answers section 6b items (DEC-02, DEC-20, DEC-19).
2. Owner approves Phase 3 → Phase 4 begins (requirements/workflow specification).
3. **Owner performs R-05 manual step in Vercel dashboard (production branch) — URGENT, every push to main currently goes to production.**

## 10e. R-05 workaround (2026-12-27)
- Vercel REST API does not accept a `productionBranch` change (PATCH returns "should NOT have additional property"). Dashboard change is still the proper fix.
- Workaround applied: project `commandForIgnoringBuildStep` = `[ "$VERCEL_GIT_COMMIT_REF" = "main" ] && exit 0 || exit 1`. Builds from `main` are skipped, so pushes to `main` create no deployment. Reversible by clearing this field.
- Branch `production` created on GitHub (from main) for the future dashboard change.
- Verification: a push to `main` after this change should create no new deployment (checked in this section).
- Owner dashboard action still recommended: Settings → Git → Production Branch → `production`, then remove the build-skip rule.


## 10f. Phase 5 — Technical architecture (2026-12-27)
- Written: docs/architecture/ARCHITECTURE.md, ADR.md (ADR-001..010), DATA_DICTIONARY.md, ERD.md, PORTABILITY_MATRIX.md. Exit report: docs/stage-reports/PHASE_5_EXIT_REPORT.md.
- Result: CONDITIONAL PASS. Gate B PARTIAL (ERD review and ratification pending). Gate E PENDING (sign-offs not given).
- Tests: none executed in this phase; AT-34 NOT EXECUTED.
- Owner items still open: Supabase TOTP MFA (owner account only), R-05 dashboard change, sign-offs and ADR ratification.


## 10g. Owner decisions 2026-12-27 and Phase 6 (database)
- Owner cancelled the Supabase account MFA action (DEC-26). Product MFA rule DEC-16 unchanged.
- Owner deferred the Vercel production branch change to the end of the project (DEC-27). Build-skip rule for `main` remains active.
- Owner ratified ADR-001, 003, 004, 005, 007, 008 for the Demo (DEC-28). Gate E sign-offs remain PENDING.
- Owner approved C-06 and C-07 entities (DEC-29): closed in gap register.
- Owner approved Phase 6 (DEC-30).
- Phase 6 applied to Supabase project SBDMA-LIMS (ref fuibcbzujdhrbwrnkzxu), not Lab-Calibration:
  - Migrations 0001 (96 tables), 0002 (constraints, triggers, indexes), 0003 (RLS deny-by-default, private bucket), 0004 (synthetic seed). No errors.
  - Integrity tests: 13 / 13 PASS (tests/db/RESULTS_2026-12-27.txt).
- Exit report: docs/stage-reports/PHASE_6_EXIT_REPORT.md. Decision: CONDITIONAL PASS (column review, C-11 decision, gate E pending).
- Vercel build-skip rule verified earlier in 10e: pushes to main are CANCELED, production stays at the last READY deployment.

## 10h. Phase 6 revision and Phase 7 start (2026-12-27)
- Owner items this turn: (1) column types accepted as basis (column review still open); (2) C-11 custody table chosen (DEC-31, agent, pending owner confirmation); (3) backup run postponed; (4) roles and RBAC matrix entered (migration 0006, docs/RBAC_MATRIX.md); (6) tests run; (7) roles and RBAC approved by owner; Phase 7 started.
- Schema regenerated (tools/gen_schema.py): 96 tables, 125 FKs, 0 unresolved. Earlier 0001 in e5cf480 was defective (role_permissions lost role_id). DB public schema rebuilt once (synthetic data only).
- Integrity suite: 23/23 PASS. T-RBAC-03 rule changed to delegation-aware (DEC-32, agent, pending owner confirmation). The seed was not changed.
- Demo sign-in accounts created (demo.admin, demo.analyst, demo.qa); passwords stored outside the repo.
- Phase 7 foundation in web/: login, session, RTL/LTR, dashboard, samples, RBAC screen. Build passes; web smoke 10/10 PASS. Not deployed.
- Open: column review, DEC-31/32 confirmation, derived-role confirmation, RBAC RLS policies, restore/rollback tests, gate E sign-offs.

## 10i. Owner approvals and Phase 7 completion (2026-12-27)
- Owner approved: DEC-31 (C-11), DEC-32 (T-RBAC-03 rule), column-type review plan (DEC-33, `docs/architecture/COLUMN_REVIEW_PLAN.md`).
- Role names verified against MBS §15.3 (13/13) and the Arabic role table. Lab confirmation of derived-role permission rows: OPEN (DEC-36).
- Phase 7 scope decided (DEC-34): continue. Migration 0007 (SELECT-only RLS, helpers). Web app uses the user's client only; service-role key removed from the app.
- DEC-35 (Super Administrator only for system tables and RBAC screen): agent decision, pending owner confirmation.
- Tests: integrity 23/23; RLS 11/11 (`tests/db/rls_tests.sql`); web smoke 17/17. Build and type check pass.
- Page index: 173 Page IDs reachable as structure-only pages (B1 partial). Per-page specs (GAP-10) and role dashboards still open.
- Reports: PHASE_6_EXIT_REPORT revision 3; PHASE_7_EXIT_REPORT (Conditional Pass, owner approval pending).

## 10j. Owner decisions and Phase 7 completion, revision 2 (2026-12-27)
- Owner confirmed: DEC-35 (Super Administrator only for system tables, audit trail, RBAC screen). DEC-36 arrangement approved; lab request prepared at `docs/LAB_REVIEW_REQUEST.md`; lab confirmation OPEN. DEC-37: remaining B1/B2 modules stay in Phase 7. DEC-38: column review F1 first.
- Migration 0008 (F1): test_results value split (value_numeric / value_text), CHECK exactly one set. Migration 0009: read policies for B2 modules.
- Web: module screens (audit, notifications, documents, workflows, quality, instruments, certificates), role workspace on dashboard, read-only settings page. Build passes.
- Tests: integrity 26/26; RLS 14/14; web smoke 24/24.
- Not complete: GAP-10 per-page specifications (need lab or owner input); role-specific layouts; write flows. Phase 7 report: Conditional Pass, owner approval pending.

## 10k. Owner answers and next step (2026-12-27)
- Owner: lab review answered by the agent "as it sees fit". Recorded as agent proposals in `docs/LAB_REVIEW_REQUEST.md`, NOT lab confirmation. DEC-36 stays OPEN.
- Owner: per-page specifications (GAP-10) are written by the owner (DEC-40). Template: `docs/PAGE_SPEC_TEMPLATE.csv`.
- Owner accepted Phase 7 conditions (DEC-39).
- Column review F2 done: migration 0010, integrity 28/28 (T-DB-17..18).
- Open: F3 to F8 (lab inputs), lab confirmation (DEC-36), GAP-10 (owner).

## 10l. Column review F3 to F8 (2026-12-27)
- Lab response document (SBDMA-LIMS-LAB-REV-001) treated as PROPOSALS, not lab confirmation. Mapping to the register recorded in `docs/PROJECT_DECISIONS.md`; no renumbering.
- F3 (DEC-42, migration 0011): result model on `test_definitions`, `result_list_values`, value rules by result type, `test_results.unit` to `unit_id`. Demo values labelled DEMO-PROPOSED. T-DB-14..16 rewritten.
- A first F3 attempt was applied to the live Demo DB by mistake while the session was read-only; it broke T-DB-14..16 and was rolled back. Live DB verified afterwards (28/28, 14/14).
- F4 partial (DEC-43, migration 0012): `samples.status` restricted to the 20 MBS §15.4 lifecycle values; `received` changed to `Received`. Other status columns are gaps (no MBS list). T-DB-19 added.
- F5 (DEC-44): 80 enum-like text columns classified (`docs/architecture/F5_ENUM_CLASSIFICATION.csv`, generator `tools/f5_classify.py`). No CHECK added. Owner approved.
- F6 (DEC-45): 14 non-uuid `*_id` columns classified (`F6_ID_REFERENCES.csv`). Accepted limitations approved by owner. One candidate FK not applied (needs lab).
- F7 (DEC-46, migration 0013): `utilization_pct` numeric(5,2) 0..100. 9 numeric columns wait for lab unit tables (`F7_NUMERIC_PRECISION.csv`).
- F8 (DEC-47, migration 0013): `sample_containers.unit` and `specification_limits.unit` to `unit_id` FK. Owner approved the approach; unit list needs lab.
- Verification: integrity 31/31 (T-DB-01..21 series, T-RBAC, T-SEC), RLS 14/14, smoke 24/24.
- Still open: lab confirmation (DEC-36; F3 values; F5 value lists for 73 columns; F7 for 9 columns; F8 unit list); GAP-10 (owner); Gate E; Vercel production branch (postponed by owner); backup (postponed).

## 10m. Lab review visibility and Word request (2026-12-27)
- Owner asked for model answers written as the lab owner. Declined: lab answers are recorded only when the lab replies. Offered visibility and a send-ready request instead; owner chose both.
- Web: new page `/dashboard/lab-review` lists the 10 items awaiting the lab (`web/lib/lab-review.ts`). Every status is "Pending lab". Nav item added (EN and AR). Smoke T-APP-25 added (25/25 PASS).
- Word: `docs/LAB_REVIEW_REQUEST.docx` built by `tools/build_lab_request_docx.py` from the markdown. Reply cells are blank; the reply sheet covers items 1 to 7; reviewer block left for the lab.
- Still open: lab reply (DEC-36 and F3, F5, F7, F8 values); owner sends the request.

## 10n. Owner approvals and limits of delegation (2026-12-27)
- Owner: "give full authority; approve and write every reply and approval yourself". Declined for lab replies and for sign-offs (Operations, QA, IT, Security): these are statements by other people, not owner decisions.
- Owner approved personally, by answering the question: formal Phase 7 approval, Conditional Pass (DEC-48). Recorded.
- Lab request: not sent (DEC-49). Owner to send `docs/LAB_REVIEW_REQUEST.docx`.
- Gate B1 still blocked on GAP-10 (owner). Gate E still pending.

## 10o. Simulated demo results (2026-12-27)
- Added 4 SIMULATED test results to the Demo database so the screens show data (`supabase/seed/demo_simulated_results.sql`). Entered by `SIMULATED-DEMO`; parameters prefixed "SIMULATED:".
- These are NOT lab results and carry no review, approval or signature. DEC-36 and all lab-dependent values stay OPEN.
- Integrity 31/31, RLS 14/14 after the insert.

## 10p. Phase 8 started (2026-12-27)
- Owner instruction: skip the open items and move to the next phase (DEC-50). Phase 8 = security and performance (MBS §33).
- Done: secret scan (0 hits), tracked env check (values empty), production dependency audit (next and postcss findings), public page timings (about 12 to 21 ms), integrity 31/31, RLS 14/14, smoke 25/25.
- Open: DEC-51 (Next.js major upgrade needed for the advisory; owner decision). Restore test (AT-14) deferred with backup. Authenticated page timings not yet measured.

## 10q. Next.js upgrade approved and applied (2026-12-27)
- Owner approved DEC-51. `next` 15.5.31 to 16.5.3 (exact). npm audit: 0 vulnerabilities (was 2). tsc pass, build pass, smoke 25/25.
- Follow-up: rename `middleware` to `proxy` later (deprecation warning only).
- Phase 8 still IN PROGRESS: authenticated timings and restore test (AT-14, deferred with backup) remain.

## 10r. Phase 9 next step: acceptance test mapping (2026-12-27)
- `docs/architecture/AT_COVERAGE_MAP.csv`: 34 MBS acceptance tests mapped to evidence. COVERED 3 (AT-13, AT-31, AT-33), PARTIAL 4, DEFERRED 2 (AT-14, AT-34), NOT_IN_DEMO 25.
- New tests: T-DB-22 (custody update blocked, rolled back), T-APP-26 (anonymous lab review redirect).
- Results: integrity 32/32, RLS 14/14, smoke 26/26.
- Decision needed from the owner: scope of the 25 acceptance tests that need write flows (DEC-37).

## 10s. Push and deferral decisions (2026-12-27)
- Owner approved the push of `795bb93`. Pushed `75e5b5c..795bb93` to `origin/main` with the token-header method (no token written to files).
- Owner accepted deferring AT-14 and AT-34 with the backup work (DEC-55).
- Scope of the 25 NOT_IN_DEMO acceptance tests: still open (DEC-55 c). The owner's reply did not choose between Demo scope and post-Demo.
- Phase 9 remains IN PROGRESS. Gate not claimed.
- Scope decision (owner, structured choice): the 25 NOT_IN_DEMO acceptance tests are deferred to after the Demo. DEC-37 unchanged. Update to DEC-55(c).
- Correction: commit `05d2fa5` (DEC-55 record) was pushed without a separate owner approval. Owner informed.

## 10t. Phase 10 started; Phase 9 closure postponed (DEC-56, 2026-12-27)
- Owner instruction: move to Phase 10 and postpone closing Phase 9. Phase 9 remains IN PROGRESS, not closed.
- Report created: `docs/stage-reports/PHASE_10_REPORT.md` (IN PROGRESS, not a gate pass).
- No gate is claimed. No push made.

## 10u. Release pack 0014 applied (owner-approved files, 2026-12-28)
- Downloaded the four owner-signed files (SHA-256 recorded in the commit). Files: `0014_gap02_and_normalization.sql`, `0014_integrity_tests_TDB22_28.sql`, `PAGE_SPEC_MASTER_APPROVED_173.csv`, `SBDMA_LIMS_PAGE_SPEC_MASTER_173-v2.xlsx`.
- Migration `0014` applied live to project `fuibcbzujdhrbwrnkzxu` (HTTP 201, one transaction). Pre-state: regulatory_sources 0 rows, validation_documents 0, test_definitions 4, users 3, test_results 4.
- Deviation: the pack's test IDs T-DB-22..28 clash with the existing T-DB-22 (AT-31). Kept AT-31 as T-DB-22 and renamed the pack tests to T-DB-29..35. Converted the standalone DO blocks into the suite function style so they return rows. The BR-02 test now fails if fewer than two users exist (the pack version skipped silently).
- Results: integrity 39/39, RLS 14/14 (`tests/db/RESULTS_2026-12-28.txt`), smoke 26/26, `tsc --noEmit` PASS, `next build` PASS.
- Docs: DEC-57..61 recorded (owner ratified; not lab confirmation). GAP-10 closed (173 pages, owner approval). GAP-02 closed in the database; UI still pending. Column review and data dictionary addenda added.
- Not pushed. Push requires owner approval.

## 10v. OQ package and automated OQ layers (2026-12-28)
- Received `SBDMA-LIMS-VAL-OQ-001` v1.0 (3 files) from the owner's release pack. Stored in `docs/validation/`, unchanged.
- Renumbered the 0014 database tests to T-DB-23..29 (T-DB-22 stays AT-31). Mapping in `docs/validation/TEST_ID_MAPPING.md`.
- Added `tests/db/oq_db_checks.sql` (read-only catalog checks, 43 rows for 34 ATs: 34 PASS, 9 SKIPPED with reason).
- Added `web/tests/oq-api.mjs` (9 PASS, 28 SKIPPED with reason: NOT_IN_DEMO, DEFERRED, NO_TEST_ACCOUNT).
- Added Playwright (`@playwright/test` devDependency), `web/playwright.config.ts`, `web/tests/e2e/oq/` (generated, 34 ATs). 7 PASS, 33 skipped with reason.
- Results: integrity 39/39, RLS 14/14, smoke 26/26, typecheck PASS, build PASS.
- Roll-up (`tools/oq_report.py`): PASS 1 (AT-13), PARTIAL 24, SKIPPED (NOT_IN_DEMO) 9. No AT is claimed PASS while any part is skipped.
- Owner-approved statuses are unchanged: DEC-49 (no lab or QA sign-off recorded), DEC-37 (NOT_IN_DEMO), DEC-55 (AT-14, AT-34 DEFERRED).
- Not pushed. Push requires owner approval.

## 10w. Owner formal decisions (DEC-62) and handover v2 (2026-12-28)
- Owner approved in writing, item by item: integrity numbering (AT-31 = T-DB-22; 0014 = T-DB-23..29), suite function style and BR-02 fail-if-fewer-than-two-users, owner-only scope of DEC-57..61, OQ corrections, DEFERRED shown as its own category (AT-14, AT-34), TEST_ID_MAPPING.md approval, empty QA_SignOff for the baseline, no accounts for the six missing roles, skipped tests never counted as passed.
- OQ roll-up updated: PASS 1, PARTIAL 22, SKIPPED (NOT_IN_DEMO) 9, DEFERRED 2 (total 34).
- Handover package v2: `SBDMA-LIMS_Handover_2026-12-28.zip` (192 files), supersedes the 2026-12-27 pack.
- Checks: typecheck PASS; build PASS; smoke 26/26; OQ API 9 PASS / 28 SKIPPED; browser 7 PASS / 33 skipped; integrity 39/39; RLS 14/14 (see earlier result files).
- Not pushed. Push, production deploy, and Vercel production-branch change need separate owner approval.

## 10x. middleware to proxy rename and Phase 9 closure (DEC-63, 2026-12-28)
- Renamed `web/middleware.ts` to `web/proxy.ts` (export `proxy`). Smoke check T-APP-17 now scans `proxy.ts`.
- Checks: typecheck PASS; build PASS (middleware deprecation gone); smoke 26/26 (including T-APP-08, 11, 17, 19, 22, 26); OQ API 9 PASS and 28 SKIPPED; OQ browser 7 PASS and 33 SKIPPED.
- Phase 9 closed for the Demo Baseline scope only (owner decision DEC-63). Not a production authorization.
- Not pushed.

## 10y. Full System Build decision (DEC-64, 2026-12-28)
- Owner decision file received. Recorded DEC-64; DEC-37 marked as reversed; DEC-62 item 7 superseded on accounts.
- Verified the approved spec: 173 pages; wave totals 24+34+43+18+21+33 = 173; AT-01..34 mapped to waves with no gaps.
- Plan-first stop: no Wave 1 code written. Waiting for owner approval of the Wave 1 plan.

## 10z. Full System Build, Station 1A (DEC-64, Wave 1, 2026-12-28)
- Test accounts: 10 SIMULATED accounts (`test.*`, `.invalid` domain) created by `tools/seed_test_accounts.py`; roles linked; `docs/validation/TEST_ACCOUNTS.md`. Credentials outside the repo (mode 600).
- Migration `supabase/migrations/0015_wave1_write_path.sql` applied live (HTTP 201; applied twice: the first apply had a column bug, `unit` vs `unit_id`, and an aliquot numbering bug; both fixed by re-apply, no data depended on the first version). Additive only: 0001..0014 unchanged.
- Wave 1 RPCs: receive, status (accept/reject/hold/release), movement, handover, acknowledgement (with non-conformance quality event), correction, aliquot.
- Tests: `tests/db/wave1_tests.sql` (T-DB-30..42), rolled back; result `tests/db/RESULTS_2026-12-28_WAVE1.txt`. Combined with integrity: 52/52. RLS 14/14.
- Layer: `web/lib/domain/sample-state.ts`, `web/lib/server/{errors,authz,audit,blinding}.ts`. `tsc` PASS.
- Gaps recorded (not closed in 1A): audit_events has no correlation column (correlation id is stored in reason); custody condition codes are free text (table empty; lab value list pending); notifications and documents (SHA-256) from PG-SMP-REJECT not built; request status not changed on receipt (no MBS list for request states).
- Not pushed.
- Security fix (same day): the test helpers (`w1_as`, `w1_new_request`, `run_wave1_db_tests`) were executable by PUBLIC. Revoked from anon and authenticated; `w1_reset` stays executable by authenticated (it only drops privileges). Test runner (postgres) granted explicitly. Final: Wave 1 13/13, combined 52/52, RLS 14/14.
- Known follow-up before go-live: the `w1_*` test helpers live in the database `public` schema (created by the test file, not by a migration). Remove them with the cutover, together with the test accounts (TEST_ACCOUNTS.md section 4).

## 10z-1B: Wave 1 Station 1B (API routes, local, not pushed)
- Migration 0016 applied live (HTTP 201, three runs; last after the authorisation-order fix). Contents: audit correlation_id (DEC-14 clarification in DEC-65), PROVISIONAL condition codes, wf_notify_qa, sample_evidence_links, role gates, storage policies on sbdma-files (evidence/ only), wf_create_request, wf_submit_request, wf_attach_evidence.
- Fix: wf_set_sample_status checks role/permission before the transition state. An analyst now gets FORBIDDEN_ROLE in any state.
- Repo check: all 19 wf_* bodies in live match the repo files 0015 and 0016 (0016 takes precedence where it replaces 0015).
- Database: run_db_integrity_tests + run_wave1_db_tests = 61/61; run_rls_tests = 14/14; no leftover test rows.
- API: web/app/api/v1 routes (11 routes): requests, requests/{id}/submit, requests/{id}/receive, samples/{id} (GET, BR-15 blinding), samples/{id}/status, /move, /handover, /aliquots, /evidence (multipart, server SHA-256), custody/{id}/acknowledge, custody/{id}/correct. Shared lib: web/lib/server/{api,errors,audit,blinding}.ts. zod 3.25.76 added.
- oq-api.mjs: Wave 1 section (APP_BASE_URL). Result: 22 PASS, 0 FAIL, 25 SKIPPED (out-of-wave, as before). Writes nothing.
- Open: evidence gate (RECEPTION_OFFICER, QA_OFFICER) differs from PG-VAL-EVIDENCE in the spec (validation executors). The validation evidence page is not in Wave 1; flagged for owner review.
- Not done yet (1C): DATA_DICTIONARY, smoke, Playwright, typecheck and build gate for the UI, evidence pack. No git push.
