## Production labels and root 404 · DEC-116

- **Labels:** in production the demo banner, the SIMULATED tags, and "all records are demo" / "demo baseline" / "demo build" wording are hidden (switch `web/lib/env-mode.ts`, `NEXT_PUBLIC_APP_ENV`). Preview and Development keep them. Record markers (DEC-07) stay.
- **404:** `/` and `/ar` no longer reach a page-less route when signed in. Fixed in `web/proxy.ts`.
- **Version:** `0.1.0` comes from `web/package.json` (not a build stamp). Owner decides the number.
- **Residue:** demo strings remain in the client i18n payload (not visible). Refactor if needed.
- **Open:** owner visual check on the signed-in dashboard. `ssoProtection` stays `all`. `QA_SignOff` empty (DEC-49). AT-14, AT-34, independent acceptance PARTIAL.

---

## Production banner fix · DEC-115

- **Symptom:** after login, `Staging environment: simulated data only` still showed on production (DEC-114 was in place).
- **Fix:** `EnvBanner` (`web/lib/w1/ui.tsx`) now reads build-time `NEXT_PUBLIC_APP_ENV` first. Production = `production` (no banner). Preview and Development = `staging` (banner shown). `tests/smoke.mjs` T-APP-05 made environment-aware.
- **Checks:** `tsc --noEmit` exit 0; local `next build` exit 0. Production rebuilt without cache; READY is recorded in the report.
- **Still open:** owner visual check after SSO login. `ssoProtection` stays `all`. `QA_SignOff` empty (DEC-49). AT-14, AT-34, independent acceptance PARTIAL.

---

## Production database · DEC-114 (clean project)

- **Production** now uses the clean Supabase project `umlxodmoxfeqewvfcmqy`, with migrations `0001–0060` applied in order. Demo and SIMULATED seed data were removed in one transaction (Annex A, option 2). Preview and Development still use the old project as staging.
- **Vercel:** Production `APP_ENV=production` (owner-authorised exception to DEC-70, production only). Deployment `dpl_CU9wngRu1QtxNv7ghWaK5pBKUNGy` (build of `main` at `dac8e5f`) is READY, and `ssoProtection` is still `all`.
- **Open:** (a) no `SUPER_ADMIN` user yet; the owner creates it in Supabase Auth and sends the UUID, then the bootstrap SQL runs. (b) `authenticated` has direct SELECT on 29 tables (DEC-67 permits this); owner to decide. (c) `QA_SignOff` empty (DEC-49). (d) AT-14, AT-34 and independent acceptance PARTIAL. (e) the token file stays mode 600; the owner rotates and deletes it.

---

## Production fix · DEC-113 · correction to DEC-112

- **Correction:** DEC-112 called production READY, but the app returned `500` on `/ar` because the Supabase variables and `APP_ENV` were missing for Production. Fixed under DEC-113 without code change.
- **Fixed:** `ssoProtection` on the project set to `all` (production protected, was `all_except_custom_domains`). Supabase variables and `APP_ENV` added for Production. Fresh build without cache: `dpl_HyTDu6gL1LXd1MNaToPRSqwmtmC6` READY / PROMOTED.
- **Check:** `/`, `/ar`, `/ar/login` return `302` to Vercel SSO, not `500`. Browser check by the owner.
- **Still open:** `QA_SignOff` empty (DEC-49). AT-14, AT-34, independent acceptance PARTIAL. `APP_ENV` non-production. Production database not yet separated from the SIMULATED data.
- **Secrets:** the token file stays mode 600, unprinted; the owner rotates and deletes it.

---

## Wave 6 · production READY on `main` · DEC-112 · owner instruction in the session

- **Decision:** DEC-112 in `docs/PROJECT_DECISIONS.md`. Official update of DEC-70: `Ignored Build Step` changed from `[ "$VERCEL_ENV" = "production" ] && exit 0 || exit 1` to `exit 1`, so `main` builds in production.
- **Production:** `52ce649` deployed as `dpl_7W2RyYvrJmApvMjFpkzjcPsEjeXP`, **READY** and PROMOTED. Alias is behind Vercel Authentication; read check from sandbox got 302 and no 5xx.
- **Still open:** `QA_SignOff` empty (DEC-49). AT-14, AT-34 and independent acceptance PARTIAL until human QA. The software release `v1.0-RC` comes before human QA sign-off.
- **Secrets:** token file mode 600, unprinted. The owner rotates and deletes it.

---

## Wave 6 · CLOSED · software promotion to `main` (release `v1.0-RC`) · DEC-111 · owner instruction in the session

- **Decision:** DEC-111 in `docs/PROJECT_DECISIONS.md`. Wave 6 close (`docs/WAVE6_CLOSE_REPORT.md`, `64b7016`) approved. `staging/wave-6` is merged into `origin/main` by a non-forced merge commit. No code, no migration, `Ignored Build Step` unchanged.
- **Still open:** `QA_SignOff` empty (DEC-49). AT-14, AT-34 and independent acceptance PARTIAL until human QA. OQ gated not re-run on 6D-CLOSE.
- **Secrets:** the token file stays mode 600 and unprinted. The owner rotates and deletes it.
- **Production:** the `main` SHA and its Vercel production deployment are recorded in the chat reply after READY, not in this file, to avoid a further commit.

---

## Wave 6 · 6D-CLOSE · Wave 6 closed on `staging/wave-6` · DEC-110 · owner file (41)

- **Report:** `docs/WAVE6_CLOSE_REPORT.md`. **Stop point:** Wave 6 closed on the branch and the report shared. **`main` promotion NOT started** (DEC-110; waits for owner approval).
- **Change:** GAP-6C1-11 closed fail-closed. DEPT_MANAGER removed from `/ai/insights` roles (`web/lib/w1/pages.ts`, `web/lib/nav.ts`, 6C-1 spec). DB guard already refused this role. No new feature. Gap register section 7 added (149 rows: OPEN 76, CLOSED 32, DEFERRED 25, PARTLY CLOSED 14, NOT STATED 2).
- **Gates (final tree):** `tsc` 0; `next build` 0; smoke **33/33** (`T-APP-09` changed to exact-number lookup, disclosed in the report); `/ai/insights` role check **8/8**; OQ API ungated 69 PASS / 0 FAIL; `run_db_suites.py` 0 FAIL. OQ gated not re-run (it writes SIMULATED rows; six `SIMULATED-6DFIX-` rows kept).
- **Manifest:** 173 / 173 IMPLEMENTED.
- **Constraints kept:** no migration `0061`; `0001–0060` frozen; `origin/main` stays `51d5a5b`; `Ignored Build Step` unchanged; `QA_SignOff` empty (DEC-49); AT-14, AT-34 and independent acceptance PARTIAL; token file mode 600, not printed; only `staging/wave-6` pushed.
- **Pushed SHA and Vercel state:** the commit that adds this section is the 6D-CLOSE commit on `origin/staging/wave-6` (see `git log -1`). Its Vercel state is recorded in the chat reply, not here, to avoid a second commit.
- **6C-3 report:** unedited. Reference `5905065`, Vercel `dpl_6EPqwvZ4jDXxqtJMKzozUJdqGoMW`.

---

## Wave 6 · 6C-1 BUILT (M17, M18, M19: 12 screens) · DEC-106 · owner file (38)

- **Report:** `docs/WAVE6_6C1_REPORT.md`. **Stop point:** 6C-1 built and tested; report shared. **6C-2 (M20) and 6C-3 (M21) not started.**
- **Screens:** PG-REG-SOURCES, PG-REG-EDITIONS, PG-REG-REFS, PG-REG-LICENSE, PG-RES-USAGE, PG-AI-CHAT, PG-AI-SEARCH, PG-AI-SOURCES, PG-AI-PDF, PG-AI-OOS, PG-AI-INSIGHTS, PG-AI-FEEDBACK. Registry `web/lib/w1/pages.ts` and `web/lib/nav.ts`. Manifest **152 IMPLEMENTED / 21 SPECIFIED**, tagged `SIMULATED-6C1`.
- **Gates:** `tsc` 0; `next build` 0; smoke **33/33**; browser role matrix **288/288** (12 personas × 12 screens × ar/en), 0 `/rest/v1/` calls, 0 HTTP 5xx, AUDITOR writes **403** (3 probes); blocked AI action refused and visible in PG-AI-FEEDBACK; advisory chat flow PASS; `run_db_suites.py` **0 FAIL**; OQ API ungated 69 PASS / 0 FAIL, gated 89 PASS / 0 FAIL (both with `--out` into `tests/evidence/w6-6c1/`); `0049` reconcile PASS; secret scan 0 hits (512 files).
- **Smoke `T-APP-13`** retargeted from `PG-REG-SOURCES` to `PG-VAL-PROJECT` (disclosed).
- **Corrections:** DEC-105 endpoint count is **66 handlers in 49 route files** (not 65). Stale `web/app/api/v1/ai/output-requests/route.ts` (outside wf6) removed. 6B verifier and its log (post-`3fb3b16` changes) committed here.
- **API gaps:** GAP-6C1-01..12 in `docs/REQUIREMENTS_GAP_REGISTER.md` §4. Key ones: no answer text from `wf6_ai_ask` (-06), PDF is JSON only (-09), no references list (-03), no search route (-07). Three API refusals narrower than the CSV (-01, -02, -11).
- **Not open:** `dpl_Apad7XERszqtoqqkhdxBmt4EBuET` is closed (DEC-93, DEC-101).
- **Open:** AT-14 and AT-34 PARTIAL until QA runs OQ/PQ (DEC-49). `QA_SignOff` empty. `origin/main` at `51d5a5b`. Token file kept at mode 600 until project end (directive 38).
- **Pushed SHA and Vercel state:** `6fd55e6` (full `6fd55e60df15a147608d0d6a77e262124a07114d`) on `origin/staging/wave-6`. Vercel `dpl_BrAFRJ77FyXuQmqp8ttRz28d77Ar` **READY** (project `sbdma-lims`). `origin/main` stays `51d5a5b`. Sandbox `website-9bcdcb01` not checked (no tool reaches it).

---

## Wave 6 · 6B CLOSED (API layer M17–M21) · DEC-105 · owner file (37)

- **Report:** `docs/WAVE6_6B_REPORT.md`. **Stop point:** 6B closed on the API scope (6C-1 since built, see top section).
- **Migrations live:** `0057_wave6_6b_read_functions` (read functions, dry run HTTP 201), `0058_wave6_6b_auditor_readonly_m20` (AUDITOR read-only guard on the 4 M20 write targets, dry run HTTP 201). Found by the HTTP test 6B-B6.
- **Gates:** HTTP 54/54; full DB suite exit 0, 0 FAIL; route-to-catalog 65/65, 0 problems; smoke 33/33; OQ ungated 69 PASS, 0 FAIL; `tsc` and `next build` exit 0; secret scan 0 hits.
- **Decisions:** P0002 → 422 (no 404; owner rule). `owner_id` nullable. S6A-47 function baseline 35 → 36 (`wf6_ai_list_models` from 0057), documented.
- **Open:** DEC-104 conflict (owner memo asked DEC-104 for batch-1 deviations and the dpl closure; the existing DEC-104 is batch 2). AT-14/AT-34 PARTIAL until QA runs OQ/PQ. Token file: keep at mode 600 until project end; delete and revoke together at final closure (directive 38).

---

## Wave 6 · 6A BATCH 2 APPLIED (M21 + close) · 6A closed on DB scope, AT-14/AT-34 PARTIAL · DEC-104 · owner file (36)

- **Live migration:** `0056_wave6_6a_m21_validation_functions` (registry `20270101071853`). Dry run in BEGIN/ROLLBACK first, with a non-empty post-check. Evidence: `tests/evidence/w6-6a/migration_0056_dry_run.log`. The live apply sent the same SQL without the file's header comments (disclosed in report §5 and §9.4).
- **Owner's FK decision:** `validation_trace_links.test_id` and `validation_deviations.test_id` now reference `validation_tests(id)`. Both tables were empty (0 rows).
- **Built:** 26 functions (24 `wf6_val_*`, 2 helpers `w6_val_*`) for the 13 PG-VAL screens. Role gating, `SELF_APPROVAL_FORBIDDEN` on documents and risks, the 0049 triggers on `validation_tests` and `change_controls`, SHA-256 append-only evidence, EXECUTE to `authenticated` only, 0 direct grants, zero new tables. `QA_SignOff` empty.
- **Tests:** `station6a_m21` 8/8 PASS (S6A-48 to S6A-55), registered in `tools/run_db_suites.py`. Full `run_db_suites.py`: 0 FAIL. station5a 45/45 unchanged (S5A-41 = 19, S5A-42 = 10). oq_db_checks 36 PASS, 0 FAIL. Evidence: `tests/evidence/w6-6a/db_suites_batch2.json` / `.log`.
- **Gates:** `tsc` exit 0; `next build` exit 0; smoke 33/33; secret scan 0 hits (1072 files).
- **Test fix (disclosed):** S6A-51 expected `P0001` for a refused DELETE; the guard raises `23514` with the DEC-09 message. Expectation corrected. Logic unchanged.
- **dpl_Apad7XERszqtoqqkhdxBmt4EBuET: closed, not open.** Closed under DEC-93 and DEC-101 (owner's memo). Read-only Vercel check: production deployment of `51d5a5b` from `main`, state `CANCELED`. It is no longer listed as an open item.
- **Open (not closed by this batch):** AT-14 and AT-34 stay PARTIAL until QA runs OQ/PQ (DEC-49). `0049` live-vs-repo reconciliation not yet run. PG-VAL role sets need owner review (report §3, item 5). M18/M20 UI and all 13 PG-VAL HTTP and UI: 6B.
- **Last pushed SHA and its Vercel state:** recorded in the reply to the owner after push.
- **Stop point:** batch 2 done. **6B not started.** It needs the owner's go-ahead. Delete `/home/user/uploads/Supabase-vercel-github access token.txt` at session end.

---

## Wave 6 · 6A-0 PLANNING COMPLETE · awaiting DEC-101 · Directive 35

- **Owner file (35):** complete 6A-0 on `staging/wave-6` only. Stop before `0048` and before any app code. Owner approves under DEC-101 after reading `docs/WAVE6_PLAN.md` and `docs/WAVE6_6A0_GAP_NOTE.md`, including §6 of the plan.
- **PR #4 (`staging/wave-6` → `main`)** was merged by the owner on GitHub as `51d5a5b`. Its tree equals `41ab050`. No app code changed. Recorded in the gap note §1.
- **Vercel (plan commit `cafb744`):** preview READY, deployment `dpl_6dJ5KfrBcHx2y2WP8ZpStzcTmRjZ`, branch `staging/wave-6`.
- **Last pushed SHA:** the commit that adds this line. Its own Vercel state is checked separately and recorded in the reply to the owner.
- **Live DB (read-only):** `require_mfa_aal2 = false` in `public.wave4_controls`; `ck_import_blocks_regulated_records` does not list `samples` (`GAP-5C3-IMPORT-SAMPLES-DB` confirmed); DEC-67 grant conflict on `resource_status_snapshots` and `sync_devices` raised for owner decision.
- **Stop point:** no `0048`, no Wave 6 app code, no DDL/DML on the live DB.

---

## Wave 6 · 6A BATCH 1 APPLIED (M20 + M18 + revoke) · 6A still PARTIAL · DEC-103 · owner file (2)

- **Live migrations:** `0053` (M20, `20270101064725`), `0054` (M18, `20270101064752`), `0055` revoke (`20270101065520`).
- **Deviation:** `0053` and `0054` applied live **without a dry run**. Recorded in DEC-103 and WAVE6_6A_REPORT §8. `0055` had a dry run.
- **Anon finding:** `w6_forbid_self_approval_change()` and `w6_forbid_self_approval_test()` (0049) were executable by anon. Revoked by `0055`. 0049 not edited. S6A-47 now checks them.
- **Tests:** station6a 31/31; station6a_m20_m18 17/17; full suite all PASS (see `tests/evidence/w6-6a/db_suites_batch1.*`). station5a S5A-41 = 19 and S5A-42 = 10 unchanged.
- **Test changes:** integrity T-DB-18 uses a rolled-back probe instead of DELETE (DEC-09). Station6a M20/M18 tests are a case function plus runner function.
- **Open:** `0049` live-vs-repo reconciliation (`list_migrations` not yet run). Unresolved owner item: `dpl_Apad7XERszqtoqqkhdxBmt4EBuET` (owner-asserted closed, not verified). Delete `/home/user/uploads/Supabase-vercel-github access token.txt` at session end. Advise the owner to revoke the exposed tokens.
- **Stop point:** batch 1 only. No `0056` (M21). 6A not closed. No 6B.

---

## Wave 6 · 6A PARTIAL (gates green for delivered scope, not closed) · Directive 37

- **Owner file (37):** close 6A and push. **Not done as asked:** 6A is not closed. The M17, M19, M20 and M21 function sets and the M18 engine are not built (see `docs/WAVE6_6A_REPORT.md` §4). Delivered scope is complete and gated.
- **Migrations applied live (SBDMA-LIMS `fuibcbzujdhrbwrnkzxu`), each dry-run first in BEGIN/ROLLBACK:** `0048` (samples CHECK, DEC-67 revoke and repoint), `0049` (`ai_pdf_extractions`, AI output gate, offline gate, SoD triggers), `0050` (sync devices visible to QA_OFFICER and AUDITOR). Logs in `tests/evidence/w6-6a/`.
- **Gates (local, on the delivered commit):** `tsc --noEmit` exit 0; `next build` exit 0; smoke 33/33; secret scan 0 hits; `run_db_suites.py` 0 FAIL (`station6a` 21/21; `oq_db_checks` 36 PASS, 0 FAIL, 9 SKIPPED as before); AT-33 PASS (3 of 3); `derived_roles_no_approve_sign` PASS.
- **Test-expectation changes (disclosed):** `station5a` S5A-41 and S5A-42 expected counts 18→19 and 9→10 (adds `ai_pdf_extractions`). `smoke.mjs` T-APP-13 retargeted from PG-AUTH-LOGIN (now IMPLEMENTED after 6A-0 reconciliation) to PG-REG-SOURCES (still SPECIFIED).
- **Pushed and deployed:** `origin/staging/wave-6` at `b3ef649`; Vercel `dpl_4Lm4LzXTXzBbWrhrB2qRamTm5toD` is `READY`. The three repointed screens work again on this deployment.
- **Not in the migration ledger:** `supabase_migrations.schema_migrations` does not list `0048`–`0050`. Recorded in the evidence logs only.
- **Flagged, not changed:** `analyst_capacity_snapshots` and `bottleneck_observations` keep direct SELECT for `authenticated` and are read by `dash/workload`. They are outside the M17–M21 list.
- **Next:** build the remaining 6A function sets (M17, M19, M20, M21, M18 engine), then re-run gates and decide closure. 6B not started.

## Wave 5 · FINAL CLOSE APPROVED (DEC-100) · Directive 34 · merge to main authorised

- **Owner file (34):** Wave 5 close approved. Manifest option 2 chosen (retag of verified W1–W3 screens, executed in 6A-0 on `staging/wave-6`). `GAP-W5-0046-LOG` accepted as historical. Ten pre-production blockers approved.
- **Merge:** `staging/wave-5` to `main` by fast-forward, no force. The merged `main` SHA is recorded below in the Wave 6 section once `staging/wave-6` exists.
- **Expected:** production deployment of `main` CANCELED by the Ignored Build Step (intended, DEC-93). Not a failure.
- **Next:** Wave 6 station 6A-0 on `staging/wave-6` (plan, gap note, manifest audit). Stop before migration `0048`.
- **Merged `main` SHA:** `a80ce52` (fast-forward from `bde3718`, pushed). `staging/wave-5` is also at `a80ce52`.
- **Wave 6 station 6A-0:** branch `staging/wave-6` at `d89edbf` (cut from `origin/main`). Manifest verified retag: 94 of 94 W1–W3 screens passed the file audit; status 140 IMPLEMENTED / 33 SPECIFIED. `tsc --noEmit` exit 0; `next build` exit 0. Secret scan on added lines: 0 hits. Plan: `docs/WAVE6_PLAN.md`; gap note: `docs/WAVE6_6A0_GAP_NOTE.md`.
- **Vercel:** `a80ce52` on `main`: production CANCELED by Ignored Build Step (expected, DEC-93). `a80ce52` on `staging/wave-5`: READY (`dpl_8pKFbxU5dgQRsMomSLqCYN9Fmq3b`). `d89edbf` on `staging/wave-6`: BUILDING at last check (`dpl_4CFS5YD8hEytm1h6UhgKJnXJP22Y`); not yet confirmed READY.
- **Stop point:** 6A-0 closed pending the Vercel READY check. `0048` and all Wave 6 app code NOT authorised.

---

## Wave 5 · UNIFIED CLOSE EXECUTED (DEC-99) · Directive 33 · STOPPED before merge to main and before Wave 6

- **Owner file (33):** 5C-3 closed. Decisions on the 5C-3 findings recorded in DEC-99 (§1 to §6). Report: `docs/WAVE5_CLOSE_REPORT.md`. Evidence: `tests/evidence/w5-close/`.
- **Branch:** `origin/staging/wave-5` only. `origin/main` stays `bde3718` (not touched). No merge to `main`. No Wave 6 work.
- **Code state:** last code commit `322d273` (unchanged). This close added documentation and evidence only. No migration, no application code, no new Playwright or HTTP run, no new SIMULATED rows.
- **Acceptance criteria:** AT-10 PASS, AT-13 PASS, AT-33 PASS (caveat: `samples` not in DB list, moved to 6A), AT-14 PARTIAL (until M21 and `GAP-W5-PROD-BACKUP-RPO-RTO`), AT-34 PARTIAL (until M21, Wave 6).
- **Migrations:** `0044–0047` are the only Wave 5 changes. `0001–0043` have 0 diff against `origin/main`. Live read-only check: 9 Wave 5 tables present, 0 direct privileges for anon, authenticated or PUBLIC. `0046` logs are thin (`GAP-W5-0046-LOG`).
- **Manifest:** 46/173 IMPLEMENTED in `page-manifest.json`. 140 screens are registered in `pages.ts` (DEC-64 count). The 94 registered W1–W3 screens still read `SPECIFIED (ID only)`. Owner decides the tags before Wave 6 (`GAP-W5-MANIFEST-STATUS`). Manifest not changed.
- **Gaps:** `GAP-5C3-IMPORT-SAMPLES-DB` moved to 6A (`0048`). `GAP-5C3-LAB-DIRECTOR-M24` kept fail-closed and open (DEC-36). `GAP-5C3-DEPT-MANAGER-POSITIVE` open, low. `GAP-5C2-SELF-REVIEW` closed (DEC-98), removed from the blockers. Seven 5C-2 deferred gaps stay OPEN.
- **Gates on `322d273`:** `tsc --noEmit` exit 0 (`tsc_5c3_final.log`). `next build` exit 0. Smoke 33/33. DB suites 0 FAIL. `oq-api` gated 89/0 FAIL, ungated 69/0 FAIL. Secret scan 0 blocking hits. Credential files mode 600 (stat only).
- **Vercel:** `322d273` READY (`dpl_98fohkbbhqp32D2Dqaiv1naPv867`). Close commit `a516546` READY (`dpl_HNMdW2hn8BYFHAy8oiEPRdT6UvMc`). Docs-only commits `12e3199` and `d60a833` READY.
- **Last pushed SHA:** the delivery-record commit that follows `a516546` (this note is written into it).
- **QA_SignOff:** empty (DEC-49). `require_mfa_aal2` stays off. `Ignored Build Step` unchanged.
- **Next exact step:** owner reviews `docs/WAVE5_CLOSE_REPORT.md` and gives explicit approval to (a) merge `staging/wave-5` into `main`, and (b) start Wave 6 (Station 6A, migration `0048`). Until then: no merge, no Wave 6.

---

## Wave 5 · STATION 5C-3 EXECUTED (DEC-98) · M24 UI and migration 0047 · STOPPED before the unified Wave 5 close

- **Owner file (32):** 5C-2 decisions recorded (DEC-98). 5C-3 approved. Report: `docs/WAVE5_5C3_REPORT.md`.
- **Migration `0047`** (additive, EXECUTE to `authenticated` only): `wf_record_document_review` refuses self-review (`SELF_REVIEW_FORBIDDEN`, 403). `wf_list_documents` accepts TRAINING_COORDINATOR. Dry run and live logs in `tests/evidence/w5-5c3/`. Migrations `0001–0046` untouched.
- **Screens (3 M24):** PG-ADM-DEPTS, PG-ADM-SITES, PG-ADM-IMPORT (dry run only). PG-DOC-TRAINING now also opens for TRAINING_COORDINATOR. Wave 5 screens: 21/21 (12 + 6 + 3). The manifest shows 46/173 IMPLEMENTED; the directive figure of 140/173 could not be reproduced from the manifest and must be reconciled at the unified Wave 5 close.
- **Closed gaps:** GAP-5C2-SELF-REVIEW, GAP-5C2-TRAINCO-DOCLIST. **Still deferred:** GAP-5C2-DOC-UPLOAD, GAP-W4-COA-STORAGE, GAP-5C2-NEW-DOCUMENT, GAP-5C2-USER-PICKER, GAP-5C2-MY-ASSIGNMENTS, GAP-5C2-WORKFLOW-WRITE, GAP-5C2-DOC-LABEL-SYNC.
- **New gaps:** GAP-5C3-IMPORT-SAMPLES-DB (DB check omits `samples`), GAP-5C3-LAB-DIRECTOR-M24 (D-5C3-1, owner decision), GAP-5C3-DEPT-MANAGER-POSITIVE (positive manager case not browser-tested).
- **AT status:** AT-10 not PASS until the unified Wave 5 close. AT-14 and AT-34 PARTIAL until Wave 6.
- **Stop point (superseded by DEC-99):** the unified Wave 5 close was executed in the next directive (see top section).
- **Delivery:** code `322d273` pushed to `staging/wave-5`. Vercel preview `dpl_98fohkbbhqp32D2Dqaiv1naPv867` READY.

## Wave 5 · STATION 5C-2 EXECUTED (DEC-97) · M22 and M23 UI · STOPPED before 5C-3

- **Owner file (31):** 5C-1 approved (DEC-97). 5C-2 approved with six screens. Report: `docs/WAVE5_5C2_REPORT.md`.
- **Screens (6):** PG-DOC-CONTROL, PG-DOC-LIBRARY, PG-DOC-REVIEW, PG-DOC-TRAINING (M22), PG-ADM-WORKFLOW, PG-NOTIF-INBOX (M23). Roles follow the 0045 role checks (D-5C2-1..3). No migration.
- **Deviation needing owner decision:** D-5C2-4. TRAINING_COORDINATOR cannot see PG-DOC-TRAINING (the DB does not let it list documents). Its API path works (201). GAP-5C2-TRAINCO-DOCLIST.
- **High gap:** GAP-5C2-SELF-REVIEW. The DB does not stop an author from reviewing their own version.
- **Browser:** role matrix 72/72 (6 screens × 6 personas × ar/en); flow 27/27; zero `/rest/v1/`; no relogins. Evidence `tests/evidence/w5-5c2/`, tagged SIMULATED-5C2.
- **Gates (final build):** tsc 0; next build 0; port 3000 killed by PID and confirmed free before the build; smoke 33/33; DB suites 0 FAIL (AT-33 and derived roles PASS); oq-api ungated 69/34/2 and gated 89/20/2, 0 FAIL, `oq-latest` untouched; secret scan 0 blocking hits.
- **Vercel:** code commit `32be7a5` preview `dpl_9digJqbkaR6oBRqp18wNwy56XYmY` READY. Delivery record commit checked after its push (see the final message).
- **AT status:** AT-10 PARTIAL until the unified close. AT-13 and AT-33 PASS. AT-14 and AT-34 PARTIAL until Wave 6.
- **Stop point:** 5C-3 (M24 sites, departments, import: 3 screens) is not started. Waiting for owner review of `docs/WAVE5_5C2_REPORT.md`.

## Wave 5 · STATION 5C-1 EXECUTED (DEC-96) · UI for M15 · STOPPED before 5C-2

- **Owner file (30):** 5B closed (DEC-96). `QA_OFFICER/admin` scope note restored to `quality setup` (seed 0006 line 61). 5C-1 approved.
- **Screens (12):** PG-RPT-AUDIT, PG-ADM-USERS, ROLES, PERM, ROLEMATRIX, AUDIT, LOGINS, BACKUP, MONITOR, FLAGS, SETTINGS, PG-SEC-SETTINGS. Plan lists 11 IDs; the 12th is PG-SEC-SETTINGS from the page-spec master. Code: `web/components/w5/` and `web/app/[locale]/{adm,rpt/audit,sec}/`. No migration. Migrations 0001–0046 untouched.
- **Browser:** role matrix 120/120 PASS (12 screens × 5 personas × ar/en), zero `/rest/v1/`. Admin flow PASS (write, derived refusal DEC-58, audit view, CSV `PROVISIONAL` + STD-21, refused AUDITOR write 403, session end 200).
- **Gates:** tsc 0, next build 0, port 3000 killed by PID and confirmed free before the final build, smoke 33/33, DB suites 0 FAIL, AT-33 PASS, derived roles PASS, oq-api ungated 69/34/2 and gated 89/20/2 with 0 FAIL, secret scan 0 blocking hits.
- **Findings pending owner decision:** D-5C1-1 (page gates narrowed to the 5B API for 4 screens), D-5C1-2 (QA_OFFICER removed from PG-RPT-AUDIT), D-5C1-4 (only own-session end), D-5C1-6 (**sign-in does not record sessions**, GAP-5C1-SESSION-NOT-RECORDED).
- **AT status:** AT-10 browser part PASS, not closed (unified close). AT-13 and AT-33 PASS. AT-14 and AT-34 PARTIAL until Wave 6.
- **Vercel:** first push `f053722` built with ERROR (test helper did not export `login`, TS2305). Fixed in the next commit. Preview for the fixed SHA is checked in the final message.
- **Stop point:** no 5C-2 until owner review of `docs/WAVE5_5C1_REPORT.md`.

## Wave 5 · STATION 5B EXECUTED (DEC-95) · API layer · STOPPED before 5C-1

- **Owner file (29):** 5A closed under DEC-95. 5B approved. Pre-production gates listed in DEC-95.
- **Migration `0046`** (cumulative, applied live after dry run): `wf_end_my_session` (GAP-W5-SESSION-END closed), `wf_end_user_session`, `wf_upsert_location`, AUDITOR may request the PG-RPT-AUDIT CSV export only. Dry run and live logs in `tests/evidence/w5-5b/`. The first apply created a stray `wf_update_department` overload; the same file drops it (attempt log kept as `migration_0046_live_attempt1.log`).
- **API:** `web/app/api/v1/wf5/` (27 route files). Audit CSV, users, roles, role matrix, login history, sessions, backup and rehearsal, monitoring, feature flags, settings, documents, versions, reviews, SOP, workflows, notifications, departments, sites, locations, dry-run imports.
- **Tests:** `tests/w5-5b/http_5b.mjs` 61/61 PASS (`SIMULATED-5B`). `tests/db/station5b_tests.sql` 14/14 PASS, registered. Full DB suites 0 FAIL, AT-33 PASS, `derived_roles_no_approve_sign` PASS. `tsc`, `next build`, smoke 33/33, `oq-api` 0 FAIL (ungated and gated).
- **AT status:** AT-10 API part PASS, closes in 5C. AT-13 and AT-33 PASS. AT-14 and AT-34 PARTIAL until Wave 6.
- **Delivery:** `e1e0921` on `origin/staging/wave-5`. Vercel preview `dpl_6Z47Xp7BamK9T4r7feLeSUmsYRhJ` READY. `main` unchanged at `bde3718`.
- **Stop point:** no 5C-1 until owner review of `docs/WAVE5_5B_REPORT.md`.

## Wave 5 · STATION 5A CLOSED (DEC-94) · DB layer only · STOPPED before 5B

- **Migrations (live, re-checked):** `0044` (M15, RBAC, audit, locked settings, backup, monitoring, sessions) and `0045` (M22 to M24). Dry runs and live logs in `tests/evidence/w5-5a/`.
- **Tables:** 9 new, all with RLS, zero grants, no physical delete, audit, and append-only where they are evidence. Feature flags, import and security settings reuse existing tables.
- **Functions:** 36 new `wf_*` across 21 screens (see `docs/WAVE5_5A_REPORT.md` §3).
- **Tests:** `tests/db/station5a_tests.sql` 45/45 PASS. Full DB suite 0 FAIL. `oq_db_checks` 36 PASS, 9 SKIPPED (same as before). `tsc` and `next build` exit 0. Smoke 33/33 (local build, port 3200).
- **Owner corrections applied:** DEC-67 zero grants for new tables (corrects the 5A-0 note). Audit read for AUDITOR and QA via `wf_*` only. `GAP-W4-DELEGATION-MODEL` deferred. AT-14 and AT-34 PARTIAL until Wave 6.
- **Gaps opened:** see `docs/WAVE5_5A_REPORT.md` §5 and the register.
- **Stop point:** no 5B and no UI until owner approves `docs/WAVE5_5A_REPORT.md`. Migration `0045` is the last migration file; the next number is `0046`.
- **Staging:** `origin/staging/wave-5` is pushed. `main` is unchanged at `bde3718`. Production is not deployed (Ignored Build Step, DEC-93).

## Wave 5 · STATION 5A-0 (planning only) · branch `staging/wave-5` · DEC-93 · STOPPED before 5A (0044)

- **Base:** `origin/main` = `bde3718` (owner PR #3). Contains the full Wave 4 final close (DEC-92).
- **Correction:** the earlier merge `13871b2` was made from a stale ref and lacked the DEC-92 docs and the merge-status note. PR #3 (`bde3718`) supplied them. Docs only, no code difference.
- **Main production:** `dpl_J9277RuZLpAmXigvRgidvyiRPn21` (`13871b2`) CANCELED by the Ignored Build Step. Kept as-is per DEC-93 option (c). No manual production deploy.
- **Wave 5 scope:** 21 screens (M15 12, M22 4, M23 2, M24 3). Cumulative 140 of 173. Remaining 33 = W6 (M17–M21).
- **Docs:** `docs/WAVE5_PLAN.md`, `docs/WAVE5_5A0_GAP_NOTE.md`. Evidence: `tests/evidence/w5-5a0/db_readonly_inspection.json`. Tool: `tools/w5_5a0_readonly_inspect.py` (SELECT only).
- **Key findings:** audit read path conflicts with DEC-35 (G-5A-01); `users`, `roles`, `permissions`, `user_roles`, `role_permissions` have no audit trigger (G-5A-02); no write functions exist for M15, M22 to M24 (G-5A-03); AT-14 and AT-34 depend on free-plan limits and on W6 pages (G-5A-06).
- **Owner decisions needed before 5A:** plan §6.1 to §6.5. Migration `0044` not written.
- **Stop point:** 5A-0 closed, awaiting owner review of the plan and decisions. No Wave 5 code or migration.

# Session handoff (SBDMA-LIMS, Wave 2)

## Wave 4 · FINAL CLOSE (M11, M12, M14) · APPROVED (DEC-92) · merge to main authorised · QA_SignOff: (empty, DEC-49)

Owner files (26), (27). Decisions DEC-90, DEC-91, DEC-92 (final close, OOS second result approved, token file mode 600, merge to `main` authorised, Wave 5 plan only). Report: `docs/WAVE4_CLOSE_REPORT.md`. Evidence: `tests/evidence/w4-close/` and `tests/evidence/w4-4c3/`.

- **Scope:** 18 new Wave 4 screens (4C-1: 4, 4C-2: 4, 4C-3: 10) plus the `PG-QLT-QA-REVIEW` activation.
- **Migrations:** `0040`–`0043` (Wave 4). `0039` is Wave 3. `0001–0038` unchanged against `origin/main`. No new migration in the close.
- **Acceptance:** AT-07 PASS (DEC-91, browser OOS auto-open proof `SIMULATED-W4CLOSE-AT07-R004854`, `GAP-3C5-AT07-BROWSER` closed). AT-09 PASS (for the directive scope; delegation is not covered, `GAP-W4-DELEGATION-MODEL` open). AT-11 PASS. AT-12 PASS. AT-33 PASS. AT-10 PARTIAL until M15.
- **Gates on `736f83c`:** smoke 33/33 (re-run, read-only); ANALYST `?q=` RLS check PASS; secret scan 0 hits; DB suites, `oq-api` gated and ungated, and Playwright as recorded in 4C-3 (same code).
- **Protected trees:** no deletions in the archive folders since the Wave 4 base.
- **Delivery:** pushed to `origin/staging/wave-4` only. `origin/main` stays `a571026`.

---

## Wave 4 · Station 4C-3 (M14 reports, 10 screens: CSV, PROVISIONAL, role gate) · BUILT AND TESTED, PENDING OWNER REVIEW · stopped before wave 4 unified close · QA_SignOff: (empty, DEC-49)

Directive 23. Decision DEC-89. Report: `docs/WAVE4_4C3_REPORT.md`. Evidence: `tests/evidence/w4-4c3/`. Tag `SIMULATED-4C3`.

- **Built:** ten M14 screens at `/rpt/*` (`PG-RPT-INTAKE`, `STATUS`, `TAT`, `OOS`, `QC`, `PRODUCTIVITY`, `INSTR`, `REAGENT`, `STABILITY`, `COA`); `ar` (RTL) and `en` (LTR). Shared view `components/w4/ReportView.tsx`. PROVISIONAL tag and STD-21 block on each. CSV export only (`?format=csv`); PDF and XLSX deferred (`GAP-W4-RPT-PDF-XLSX`).
- **Role gate:** ANALYST, SUPER_ADMIN and unlisted roles are Forbidden on all ten. DEPT_MANAGER is Forbidden on productivity (DEC-89; this overrides the approved CSV row). `GAP-W4-REPORT-DEPT-SCOPE` stays OPEN/DEFERRED. `0040` and `0001–0043` unchanged. No migration `0044`.
- **Smoke T-APP-06 (owner-approved change):** the samples dashboard shows the newest 200 rows and fixture rows pushed `DEMO-S-0001` out. Added an exact-match `?q=sample_no` filter to `/dashboard/samples`; T-APP-06 now searches for it and matches the result cell. No fixture rows deleted (DEC-09).
- **Gates (final build):** `tsc` 0; `next build` 0; smoke 33/33 (T-APP-17 PASS); `oq-api` ungated 69/34/2/0, gated 89/20/2/0; DB suites 0 failures, AT-33 and derived roles PASS; Playwright flow 20/20 and role matrix 200/200 (0 mismatches, 0 `/rest/v1/`); 4C-2 regression matrix PASS (run before the `?q=` change); secret scan 0 blocking hits; credential files mode 600.
- **Acceptance:** AT-07 and AT-09..12 stay not PASS until wave 4 closes. AT-10 stays PARTIAL until wave 5.
- **Open for owner review:** DEC-89 (role deviation on productivity; DEPT_MANAGER scope deferred); the T-APP-06 search change; `GAP-W4-RPT-PDF-XLSX`.
- **Not verified:** `tokens` file mode (not found under `/home/user` within three levels).
- **Delivery:** pushed to `origin/staging/wave-4` only. `origin/main` stays `a571026`. Vercel preview status is recorded in the 4C-3 close message, not in this file.

---

## Wave 4 · Station 4C-2 (M12 CoA: builder, versions, revoke, public verify) · BUILT AND TESTED, PENDING OWNER REVIEW · stopped before 4C-3 · QA_SignOff: (empty, DEC-49)

Directive 22. Decision DEC-88. Report: `docs/WAVE4_4C2_REPORT.md`. Evidence: `tests/evidence/w4-4c2/`. Tag `SIMULATED-4C2`.

- **Built:** `PG-COA-BUILDER`, `PG-COA-VERSIONS`, `PG-COA-REVOKE` (role-gated), `PG-COA-VERIFY` (public) at `/coa/*`; `ar` (RTL) and `en` (LTR). Loading, empty, error, blocked and Forbidden states. Registered in `pages.ts`, `nav.ts`, `modules.ts`, `proxy.ts`, `page-manifest.json` (four entries IMPLEMENTED, SIMULATED-4C2).
- **Database:** no new migration (`0044` not needed). Reuses 0040/0042 CoA functions and 0043 reads. `0001`–`0043` untouched. `tests/db/station4c2_tests.sql` 15/15 PASS, registered in `tools/run_db_suites.py`.
- **DEC-87 applied:** service role only in `web/lib/server/wf4.ts` (`import "server-only"`, T-APP-17). No password rotation (DEC-80). Verification key returned once; only SHA-256 stored. PDF storage is `GAP-W4-COA-STORAGE` (pre-production blocker). Six pre-production blockers recorded; none blocks 4C.
- **Browser:** AT-07 M12, AT-11 cycle and AT-12 public verify: flow 20/20 PASS on the final build (`CoA-2026-000015`). Role matrix 100 rows, 0 mismatches, 0 `/rest/v1/` requests. Excluded roles get the standard Forbidden state. Public verify shows only the seven fields.
- **Gates:** port 3000 killed by pid and confirmed free before the final build; `tsc` 0; `next build` 0; smoke 33/33; DB suites 0 FAIL (AT-33 and derived roles PASS); `oq-api` ungated 69/34/2/0 and gated 89/20/2/0; secret scan 0 hits (777 files); protected trees untouched.
- **Closed by DEC-88:** `GAP-W4-AMEND-REREVIEW` (intended GxP behaviour), `GAP-W4-EXEC-CERT-ROLE` (six roles confirmed), `GAP-3A-DIRECT-SELECT` (live privilege check). Still open and deferred: `GAP-W4-SHELL-H1`, `GAP-W4-REVIEW-EMPTY-STATE`. Still open: `GAP-W4-PDF-ARABIC`, `GAP-W4-COA-STORAGE`, `GAP-W4-COA-QR-TOKEN`, `GAP-W4-AUTH-FLAKE` (no unproven claim).
- **AT status:** AT-07, AT-09 to AT-12 stay **not PASS** until 4C-3 and wave 4 close. AT-10 stays PARTIAL until M15 (wave 5).
- **Live state:** `SIMULATED-4C2` fixtures kept (none deleted); CoA `CoA-2026-000013` and `CoA-2026-000015` issued and revoked. `require_mfa_aal2` = `false` (demo).
- **Delivery:** commit and push to `origin/staging/wave-4` only (no force). Commit `eccb414`; Vercel `dpl_6EeKEHvw4tetmyT3KzJELR7W1i4t` READY for `eccb414` (preview of `staging/wave-4`, checked 2026-12-27). `origin/main` stays `a571026`.
- **Next:** stop. 4C-3 (M14 reports, 10 screens) only after owner review of this station.

## Wave 4 · Station 4C-1 (M11 review, approval, e-signature) · BUILT AND TESTED, PENDING OWNER REVIEW · stopped before 4C-2 · QA_SignOff: (empty, DEC-49)

Directive 22. Decision DEC-87. Report: `docs/WAVE4_4C1_REPORT.md`. Evidence: `tests/evidence/w4-4c1/`. Tag `SIMULATED-4C1`.

- **Built:** `PG-REV-INBOX`, `PG-REV-TECH`, `PG-REV-APPROVAL`, `PG-REV-SIGN` at `/rev/*`; `PG-QLT-QA-REVIEW` activated as the QA_OFFICER path. `ar` (RTL) and `en` (LTR). Loading, empty, error and blocked states. Registered in `pages.ts`, `nav.ts`, `page-manifest.json`.
- **Migration:** `0043_wave4_4c1_review_reads.sql`: read functions only (`wf_list_review_queue`, `wf_get_sample_review`). Dry run and live apply logged. Grants are `execute` on those two functions (role gates inside), no table grants. `0001`–`0042` untouched.
- **DEC-87 applied:** service role only in `web/lib/server/wf4.ts`, which imports `server-only` (smoke T-APP-17). No demo password rotation (DEC-80). CoA key returned once; only SHA-256 stored; PDF storage is `GAP-W4-COA-STORAGE` (blocker). Six pre-production blockers recorded; none blocks 4C.
- **Browser:** review flow AT-09 23/23 PASS (includes AT-10 `version_no = 2`, reason ≥15, and AT-07 M11 open-OOS block). Role matrix 126 rows, 0 `/rest/v1/` requests, direction correct. Certificates module error for four personas (`GAP-W4-EXEC-CERT-ROLE`, owner to confirm). `dash/exec` deviation card fixed for AUTH_APPROVER (`GAP-W4-DASH-DEV-ROLE`, closed).
- **Gates:** smoke 33/33; `tsc` 0; `next build` 0; DB suites 0 FAIL (269 checks passed, AT-33 and derived roles PASS); `oq-api` ungated 69/34/2/0 FAIL, gated 89/20/2/0 FAIL (written to 4C-1 folder, `oq-latest` untouched); secret scan 0 hits; protected trees untouched. Port 3000 was not killed before the gates (see report §3).
- **AT status:** AT-07, AT-09 to AT-12 stay **not PASS** until 4C-2, 4C-3 and wave 4 close. AT-10 stays PARTIAL until M15 (wave 5).
- **Open for owner:** `GAP-W4-EXEC-CERT-ROLE` (certificates role list), `GAP-W4-AMEND-REREVIEW` (amendment returns to technical review), `GAP-W4-SHELL-H1` (duplicate h1, low), `GAP-W4-REVIEW-EMPTY-STATE` (low). `GAP-W4-AUTH-FLAKE` stays open with no unproven claim.
- **Live state:** 24 SIMULATED-4C1 samples kept (none deleted), 3 OOS cases on them; `require_mfa_aal2` = `false` (demo).
- **Delivery:** commit `e1ac8fc` pushed to `origin/staging/wave-4` (not force). Vercel `dpl_DWKRvTbh3F` READY for `e1ac8fc`. `origin/main` unchanged at `a571026`.
- **Next:** stop. 4C-2 (CoA) only after owner review of this station.

## Wave 4 · Station 4B (API `/api/v1/wf4/`) · PENDING_WAVE (DEC-87) · stopped before 4C-1 · QA_SignOff: (empty, DEC-49)

Owner file `عمل ممتاز ومنضب (21).txt`. Decision DEC-86. Branch `staging/wave-4`. Report: `docs/WAVE4_4B_REPORT.md`. Commit `2703558`; Vercel `dpl_HPH8Af7xXK9SxTj7rvdjtmHm2BbQ` (for `2703558`). Closed as `PENDING_WAVE` by DEC-87.

- **Scope built:** 10 HTTP handlers in 9 route files under `web/app/api/v1/wf4/` (M11 review, amend, technical review; M12 CoA list, issue, detail, PDF, revoke, public verify; M14 ten report names through one route). Zod validation. Errors 401/403/404/409/422 and `REAUTH_REQUIRED`; no raw DB text returned.
- **Migration:** `0042_wave4_4b_coa_document.sql` (additive: `wf_get_coa_document`, authenticated EXECUTE only). Dry run in BEGIN/ROLLBACK, then live. `0001`–`0041` untouched. Ledger not updated (`GAP-W4-MIGRATION-LEDGER`).
- **Tests:** HTTP suite `tests/w4-4b/http_4b.mjs` 72/72 PASS on `SIMULATED-4B-20261231033601`. AT-07, AT-09 to AT-12 proven over HTTP and DB only; not closed as PASS until 4C browser tests. AT-10 stays PARTIAL until M15 (wave 5).
- **Gates:** `tsc` exit 0; `next build` exit 0; smoke 33/33 (T-APP-17 narrowed to `lib/server/wf4.ts`, owner to ratify, `GAP-W4-SMOKE-SERVICE-ROLE`); all DB suites 0 FAIL; AT-33 PASS; `derived_roles_no_approve_sign` PASS; `oq-api` ungated 69 PASS / 34 SKIPPED / 2 PARTIAL, gated 89 PASS / 20 SKIPPED / 2 PARTIAL, 0 FAIL each; secret scan 0 hits.
- **Incidents:** (1) A diagnostic printed the first 60 characters of each line of `test_accounts_credentials.txt`, exposing passwords for 11 Wave 1 test accounts. Owner decision on rotation needed (`GAP-W4-CRED-EXPOSURE`; DEC-80 stands). (2) One analyst 401 in one of three HTTP runs; not reproduced (`GAP-W4-AUTH-FLAKE`).
- **Pre-production blockers:** `GAP-W4-TOKEN-ENTROPY` (about 122 bits, not 256), `GAP-W4-RESULT-FIXTURE-DELETE`, `GAP-W4-MFA-DEMO-ENROLLMENT`.
- **Live state:** `require_mfa_aal2` = `false` (demo). 35 SIMULATED-4B samples, 34 reviews, 4 CoA certificates, 9 OOS cases kept (DEC-09). Protected files still mode 600.
- **Next (4C-1):** M11 screens and review inbox (`GAP-W4-REVIEW-INBOX`). Not started. Owner to merge wave 4 to `main` by PR when ready.

## Wave 4 · Station 4A (database) · CLOSED · stopped before 4B · QA_SignOff: (empty, DEC-49)

Owner file `عمل ممتاز ومنضب (20).txt`. Decision DEC-85. Branch `staging/wave-4`. Report: `docs/WAVE4_4A_REPORT.md`.

- **Migrations applied live:** `0040_wave4_4a_m11_m12_m14.sql` and `0041_wave4_4a_verify_grant.sql`. Both dry-run in BEGIN/ROLLBACK first. 0001–0039 untouched. `schema_migrations` not updated (GAP-W4-MIGRATION-LEDGER).
- **Functions (DB):** review, approval, e-signature, amendment, CoA issue/revoke/verify/list/get, exec counts, and 10 `wf_report_*` reads. Names avoid `wf_list_coa` and `wf_record_coa`.
- **Tests:** `tests/db/station4a_tests.sql` 40/40 PASS live. Registered as `station4a`. All DB suites 0 FAIL. AT-33 PASS. derived_roles_no_approve_sign PASS. `oq_db_checks` 36 PASS / 9 SKIPPED / 0 FAIL.
- **Web:** exec dashboard and certificates module moved from direct `certificates` reads to RPCs. `tsc` exit 0. `next build` exit 0. Smoke 33/33.
- **Secret scan:** 0 hits (tracked and new files).
- **Protected files:** token file and `test_accounts_credentials.txt` at mode 600, not printed.
- **Playwright 14/14:** confirmed from `tests/evidence/w3-close/playwright_w3close.log` (not rerun).
- **Live fixtures:** SIMULATED-4A rows remain (DEC-09). `require_mfa_aal2` = `false`.
- **Open:** GAP-W4-MFA-DEMO-ENROLLMENT, GAP-W4-COA-PDF (4B), GAP-W4-DELEGATION-MODEL, GAP-W4-REJECTED-QA-SEMANTICS, GAP-W4-REPORT-DEPT-SCOPE, GAP-W4-UI-BROWSER, GAP-3C4-KNOWN-DEFECTS. AT-07, AT-09, AT-10, AT-11, AT-12 are DB-proven only and not yet PASS in the matrix.
- **Not started:** 4B (API `/api/v1/wf4/`), 4C (UI). Wave 3 stays `PENDING_WAVE`. `main` not touched (`origin/main` = `a571026`, owner PR #2; its production deploy is CANCELED, as with DEC-83).
- **Next exact step:** owner reviews `WAVE4_4A_REPORT.md` §7 (decisions beyond the file) and answers. Then 4B starts.

---


## Wave 4 · Station 4A-0 (planning only) · STOPPED for owner review · QA_SignOff: (empty, DEC-49)

Owner file `عمل ممتاز ومنضب (19).txt`. Decision DEC-84. Branch `staging/wave-4`, created from `fff0a37`. Wave 3 stays `PENDING_WAVE`.

- **DEC-84 recorded.** OQ-W3-ADMIN-VIEW closed as intended compliance behaviour (SUPER_ADMIN blocked from wave-3 screens). SIMULATED leftover rows stay (DEC-09). Owner merges `staging/wave-3` to `main` by PR; the agent does not touch `main`. `origin/main` was at `1726bc6` (DEC-83 PR #1). The owner then merged `staging/wave-3` by PR #2 (`a571026`, contains `fff0a37`). Production deployment `dpl_2JmtCiA2mw5tKSswNjbtREdxTKkn` for `a571026` is CANCELED by the Ignored Build Step (exit 0), the same pattern as DEC-83. Not fixed in this session; owner to decide.
- **Secret scan on `fff0a37`:** 0 real-secret hits (token-pattern and assignment scans).
- **Wave 4 scope (DEC-64):** 18 pages: M11 4, M12 4, M14 10. After Wave 4: 119 of 173 pages. Remaining: W5 21, W6 33.
- **Live read-only checks:** no database write, no migration. Core tables exist and are empty. No review, approval, signature, CoA issue/revoke/verify function exists. No function sets `Under_Technical_Review`, `Under_QA_Review` or `CoA_Issued`. `electronic_signatures` has no `record_hash`. `certificates` has no verification token and keeps baseline SELECT for `authenticated`.
- **Documents:** `docs/WAVE4_PLAN.md` (plan, 9 owner decisions in §6), `docs/WAVE4_4A0_GAP_NOTE.md` (live evidence and gaps G1–G10).
- **Not started:** migration `0040`, any database change, any UI code. Wave 4 stops until the owner answers `WAVE4_PLAN.md` §6.
- **Still open:** GAP-3C4-KNOWN-DEFECTS (items 1–9, list not in repo). AT-04, AT-05, AT-07 PARTIAL. AT-07 browser proof moves to Wave 4 (4C). AT-10 needs M15 pages (Wave 5).
- **Credentials:** token and test-account files stay mode 600, not printed. No password rotation (DEC-80).

---


## Wave 3 · Unified close (owner directive 18) · PENDING_WAVE · QA_SignOff: (empty, DEC-49)

Report: `docs/OQ_RUN_WAVE3_20261231.md`. Matrix: `docs/AT_COVERAGE_MAP_WAVE3.csv`. Decisions: DEC-83 (directive 18), DEC-82 approved retroactively. Owner directive `عمل ممتاز ومنضب (18).txt`.

- **Status: wave 3 PENDING_WAVE.** Not closed for QA. Stopped after the unified close report. Not merged to `main`. Wave 4 (M11/M12) not started.
- `origin/main` stays at `1726bc6` (PR #1 merge accepted by owner, DEC-83). Production deployment `dpl_Bh3UykG7WDSRCfqEZM4g9cA3MpoG` CANCELED. Not reverted, not force-pushed.
- Vercel: `3cb8f25` `dpl_AcPj2Gp9Kd1DGLfHwtoeDJghpJoe` READY. `d919634` `dpl_BGdBogYq7XFAh4bJ2E5DodeQ9DTS` READY. **Close commit `bcfea84` `dpl_8pAEfJK1Hha7EjM3txsKZykgja6V` READY** (staging/wave-3).
- Gates: tsc 0; next build 0; smoke 33/33 (run from `web/`; the earlier MODULE_NOT_FOUND was run from the repo root); DB suites exit 0 (`w3close` 5/5; OQ DB 36 PASS / 9 SKIPPED / 0 FAIL); OQ API ungated 69/34/2/0, gated 89/20/2/0; unit 4/4; Playwright 14/14 incl. page-role matrix; HTTP close 26/26.
- Page-by-role matrix: 8 personas x 43 pages = 344/344 PASS, 0 HTTP 500, 0 app errors, 0 `/rest/v1/` requests. ar/RTL (QA): 43 pages, 0 errors.
- Privilege: 29 wave-3 tables, zero direct grants (approved as the count, DEC-83). GAP-3C5-PRIV-SET closed. No 34-table proof claimed.
- Fixed: SQLSTATE 23514 maps to 422 in `toApiError` (GAP-SHARED-FROMDBERROR-23514 closed).
- Migrations: `0038` (planned, 3C-5), `0039` (unplanned, DEC-82 approved). 0001–0037 unmodified.
- Open and deferred: GAP-3C4-LOT-READ-ROLES, GAP-3C5-PROTOCOL-AUTH-APPROVER, GAP-3C5-BATCH-DEPOSIT, GAP-3C5-SCHEDULE-DUE-DATE. GAP-3C1-ANALYST-SCOPE and GAP-3C5-STAB-ANALYST-SCOPE stay open, fail-closed.
- AT-04, AT-05, AT-07: PARTIAL, not claimed as passed. AT-07 browser attempt not made (needs a SIMULATED fixture; approval and CoA parts are Wave 4).
- Owner question: OQ-W3-ADMIN-VIEW (approved registry gives SUPER_ADMIN no wave-3 page).
- Leftover SIMULATED rows from failed and first-run attempts (3C-5 and W3CLOSE) are not rolled back. Synthetic only.
- Not verified: prior 3C-4 known defects (items 1–9).
- Next: owner review. Decide on `origin/main` (kept at `1726bc6`). Then owner decides on OQ-W3-ADMIN-VIEW and the AT-07 fixture.

---


## Wave 3 · Station 3C-5 (M09 stability) · CLOSED, stop before wave-3 unified close

Report: `docs/WAVE3_3C5_REPORT.md`. Owner directive `عمل ممتاز ومنضب (17).txt`. Decisions DEC-80 (3C-4 close), DEC-81 (3C-5), DEC-82 (unplanned 0039).

- Built: nine PG-STB pages, nav and registry entries, GET routes, `web/lib/w1/stb.ts`, study picker. TRENDS and REPORTS are PROVISIONAL (GAP-11).
- Migrations: `0038` (planned under the directive, 11 read RPCs, EXECUTE for authenticated only). `0039` (**UNPLANNED, flagged**: fixes `wf_stability_report` 42702 for every study). 0001–0037 unmodified.
- Gates (final build): tsc 0; next build 0; smoke 33/33; DB suites exit 0 (station3c5 14/14, AT-33 PASS, OQ DB 36 PASS / 9 SKIPPED / 0 FAIL); OQ API ungated 69/34/2/0, gated 89/20/2/0; Playwright 15/15; secret scan 0 real-secret hits.
- Write cycle `SIMULATED-3C5` (final run `write_cycle_20261231013726.json`), with refusals 409 NO_TIMEPOINTS, 409 TIMEPOINT_NOT_SCHEDULED, 403 FORBIDDEN_ROLE (analyst activate, dept approve).
- Privilege: 29 wave-3 tables, zero direct grants. The owner's "34" and "33" counts are not reproducible (GAP-3C5-PRIV-SET, owner confirmation requested). No 34-table proof is claimed.
- **Needs owner decision:** `origin/main` is at `1726bc6` (merge of staging/wave-3, containing 3C-4 `b24768a`), not `b39eb19`. Not changed here. DEC-81 items 2 and 3 (ANALYST scope, "assigned" wording). DEC-82 (0039). Gaps: GAP-3C5-STAB-ANALYST-SCOPE, GAP-3C5-PROTOCOL-AUTH-APPROVER, GAP-3C5-BATCH-DEPOSIT, GAP-3C5-SCHEDULE-DUE-DATE, GAP-SHARED-FROMDBERROR-23514.
- Vercel: `b24768a` READY (`dpl_Exnhru3pziKRzgEtnp2UwY7og5i6`). New SHA: see §9 of the 3C-5 report.
- Not claimed: AT-04, AT-05, AT-07. OQ PARTIAL rows AT-07 and AT-03. The 9 SKIPPED DB checks are not PASS.
- Next: owner review. Wave-3 unified close is NOT started.

## Wave 3 · Station 3A (branch `staging/wave-3`)

- Branch: `staging/wave-3` (origin). `origin/main` stays `b39eb19`. No production change.
- Done in 3A: `3A-0` gap note (`docs/WAVE3_3A0_GAP_NOTE.md`, stop condition NOT triggered); DEC-74 recorded; migrations `0027` (M06), `0028` (M10), `0029` (M08), `0030` (M09) dry-run in ROLLBACK, then applied to the live project; `tests/db/station3a_tests.sql` (13 checks, 13 PASS) registered in `tools/run_db_suites.py`.
- DB gates on the live project after 3A: rls 25/25, integrity+wave1 64/64, wave2 31/31, 2C 16/16, 2C2 4/4, 2C3 4/4, 2C4b 5/5, 3A 13/13. 0 FAIL. AT-33 `no_exposed_test_functions` PASS.
- DEC-67 on the live DB: `authenticated` has 0 non-SELECT grants on the Wave 3 tables.
- AT-33: `tests/db/oq_db_checks.sql` now also counts `test_%` routines. Exception: `prorettype = 'trigger'::regtype` only, which covers `test_results_validate` (migration 0011, production trigger, not renamed). Owner-approved (file 11). Live result: 0 exposed, PASS.
- Migration `0031_wave3_dec67_select_hardening.sql` (owner file 11): revoked direct SELECT for `authenticated` on `documents`, `test_results`, `test_runs`. Kept SELECT, with RLS, on six Wave 3 tables that Wave 1/2 pages read directly: `calculation_versions` (dash/kpi), `capa_actions`, `deviations`, `oos_cases`, `quality_events` (dash/oos, dash/exec), `units_of_measure` (w1 options). Removing these would break existing pages. Owner decision needed: move those reads to `wf_*` in a Wave 3 page task.
- Final gates after 0031 (live): all DB suites 0 FAIL (rls 25, integrity+wave1 64, wave2 31, 2C 16, 2C2 4, 2C3 4, 2C4b 5, 3A 13); AT-33 PASS; smoke 33/33 (`web/tests/smoke.mjs` on `next start`, port 3100); `tsc --noEmit` PASS.
- Tokens: kept in `uploads/` (mode 600) for the rest of the system build, per owner file 11. Delete only on the owner's explicit instruction, at the end of the system.
- Vercel: `3a7ba13` (final 3A commit, 0031 included) preview `dpl_AUadaigkYg1qJ5d2SqG3R7c6Di7K` is **READY**. Branch preview: https://sbdma-lims-git-staging-wave-3-tadkeeras-projects.vercel.app (deployment https://sbdma-lims-a5qyk89u5-tadkeeras-projects.vercel.app). `5ac8a72` preview `dpl_EoWYACu73Zh3vmySgKBV5H6gFGTM` was READY too.
- **Station 3A: closed** at `3a7ba13` (pending the owner's acceptance). Next station: 3B, not started (owner: stop after the 3A report).
- Next station: 3B. Stop after the 3A report, before 3B.

---


Updated with every push (DEC-72). A new session can resume from here without the chat history.

- Branch: `staging/wave-2` (origin: https://github.com/tadkeera/SBDMA-LIMS)
- Protected: `origin/main` and `origin/production`. No commit, push or merge there without the owner's explicit approval after the wave-closing report (DEC-18, DEC-27, DEC-49).
- Pushed SHAs on `origin/staging/wave-2`:
  - `3f73367`: first backup push (2A, 2B, 2C-1, 2C-2, 2C-3; 119 files). Vercel preview `dpl_4J7SuAArHLfWtDpKYqPbXC6sSEZX` (project `sbdma-lims`) was building at the time.
  - `d15c476`: 2C-4 partial push (earlier commit in this branch). Vercel `dpl_4J7…` was READY on 3f73367; `dpl_6kyQ…` was READY on d15c476.
  - `5b99957`: 2C-4 closing set (UI form tests, DB harness cleanup, OQ report PENDING_WAVE). Vercel preview `dpl_C53J5BoJq4ZPAd4ftVV2mfsNxcCR`: **READY**, target preview (not production). Branch preview URL: https://sbdma-lims-git-staging-wave-2-tadkeeras-projects.vercel.app (deployment URL: https://sbdma-lims-mlvmjfr5e-tadkeeras-projects.vercel.app).
  - The latest SHA is the HEAD of `origin/staging/wave-2` (see `git log`). The docs commit that records this table is the HEAD after `5b99957`.
- Station 2C-4: **done for this scope; Wave 2 NOT closed.** Report: `tests/evidence/oq-latest/W2_STATION_2C4_REPORT.md`. Wave 2 status **PENDING_WAVE**.
  - Gates: tsc PASS, build PASS, smoke 33/33, page-by-role 0 real mismatches (348 checks; the 6 flagged rows are the expected PG-AUTH-LOGIN 307), load 0 mismatches (138), DB suites 0 FAIL (rls 25, integrity+wave1 64, wave2 31, station2c 16, 2C-2 4, 2C-3 4, oq_db 44), oq-api gated 61 PASS / 0 FAIL, ungated 50 PASS / 0 FAIL (separate output).
  - UI (gated, SIMULATED): W1 registration form PASS; AT-05 UI PASS (4 steps); AT-04 UI PASS (3 steps); AT-03 UI OPEN (no `Registered` sample; accession not yet run). Final full gated Playwright run: 27 passed, 29 skipped (fixme), 0 failed.
  - Harness cleanup: 9 test-only functions dropped from the live DB after their suites ran (list in the 2C-4 report). `test_results_validate` (trigger) and `wf_*` product functions kept.
  - OQ roll-up: `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md` (PASS 3, PARTIAL 23, PENDING_WAVE 6, DEFERRED 2). Baseline `2026-12-28` intact. `QA_SignOff` empty. No third-party sign-off (DEC-49).
  - Open: AT-03 UI (needs accession to `Registered`); GAP-W1-UI-FORM-E2E (only the registration form covered); AT-04/AT-05 PARTIAL due to fixme items in other specs; third-party sign-offs.
- Next exact step: owner review of the 2C-4 report and the Wave 2 closure decision. Stop before `origin/main` (no merge without explicit approval). Optional before closure: run the accession steps to `Registered` and rerun `08-ui-forms-wave1-wave2.spec.ts` for AT-03.
- Station 2C-4b, evidence read (owner file 9): **GAP-W1-EVIDENCE-LIST closed; GAP-W1-UI-FORM-E2E PASS for its defined scope.** No grant was added (owner decision, DEC-67). Migration `0026_wave2_station2c4b_evidence_read.sql` (applied live; `schema_migrations` 20261230200000) adds `wf_list_sample_evidence(p_sample_id)`: SECURITY DEFINER, `authenticated` only, refuses ANALYST outside the sample scope (`FORBIDDEN_SCOPE`), returns metadata only (no `storage_key`). The GET on `/api/v1/samples/{id}/evidence` and the detail page use it. DB suite `station2c4b_tests.sql` 5/5 (S2C4B-01..05).
- Evidence (this pass): spec 09 5/5 (`s2c4b_09_run26.txt`); full gated Playwright 32 pass / 28 skip / 0 fail (`s2c4b_ui_full_final5.txt`, configured reporters, `e2e-results.json` regenerated); oq-api gated 61/22/0 and ungated 50/31/0 (separate output); smoke 33/33; page-by-role 348 (6 expected PG-AUTH-LOGIN 307); load 138/0; DB suites 0 FAIL, OQ DB 36 PASS. Final complete gated run: `w1-OQ-W1-20261230-2028.json` (57 entries, 0 failed). Report: `tests/evidence/oq-latest/W2_STATION_2C4_REPORT.md`.
- **Pushed `f4d634a`** on `staging/wave-2`. Vercel `dpl_2bxiJdL1HqQVYA6ZaWMarTGP6sQS` **READY**. Branch preview: https://sbdma-lims-git-staging-wave-2-tadkeeras-projects.vercel.app. Deployment: https://sbdma-lims-d7rlcs5mr-tadkeeras-projects.vercel.app.
- Open for the owner: the analyst rule of `wf_list_sample_evidence` is the existing `analyst_can_see_sample` (test assignment OR custody involvement). Owner's wording says "assigned". Not changed; decide whether to narrow it.
- Wave 2 stays PENDING_WAVE. AT-01..AT-05, AT-30, AT-32 stay PARTIAL as a whole. Not merged to `origin/main`.
- Vercel note: `dpl_C53J5BoJq4ZPAd4ftVV2mfsNxcCR` (`5b99957`) and `dpl_JB8EMvi8kvcXwrmpha5uRhVdSR8r` (`0c52ec8`, handoff) are READY.
- Test harness note: `tests/db/*.sql` installs `run_*_tests` functions. Run each file before its suite, then drop it again (see the 2C-4 report, section 2).
- Gate before every push: secret scan (0 hits); `web/AGENTS.md`, `.env*`, `test_accounts_credentials.txt` and keys excluded; `npx tsc --noEmit` passes.
- Push method used in this sandbox: the GitHub token is read from the uploaded token file via `source /home/user/work/load_tokens.sh` and passed through an inline credential helper for that single command. Nothing is written to `.git/config` or to the repo.
- Vercel: production is not changed. The preview for the branch is checked after each push (state and SHA reported).
- Open gaps: `tests/evidence/oq-latest/W2_STATION_2C3_REPORT.md` (GAP-2C3-*), `docs/REQUIREMENTS_GAP_REGISTER.md`, and the Wave 1 and Wave 2 gap lists.
- DEC-73 pushed as `64ea0fb` on `staging/wave-2` (docs only): analyst evidence visibility keeps `analyst_can_see_sample`. Vercel preview for `64ea0fb`: `dpl_xApxJEtkMc6p2HCNBMQNMxMsWvUy` **READY** (branch alias sbdma-lims-git-staging-wave-2-tadkeeras-projects.vercel.app).
- **Pre-Wave-3 baseline on `origin/main` = `b39eb19fc6e4ecb0ec855c00995f869da3910220`** (`--no-ff` merge of `staging/wave-2` at `64ea0fb` into `f6ea482`). Commit message: "Wave 2 stations 2A–2C-4b (PENDING_WAVE): not closed, not QA sign-off (DEC-49)". Owner approval: file 10. Pre-push scan on the merged tree: 351 files, 0 token hits, 0 secret-value hits; the only forbidden-name flag is `web/.env.example` (empty tracked template, false positive).
- Production check for `b39eb19`: Vercel production deployment `dpl_Fgkj1V39KzcocgF8WdyLMVpAzDnD` is **CANCELED** ("Ignored Build Step command returned exit code 0"). Its production alias was not reassigned. Production stays on the earlier deployment (`dpl_Dgk9QNaELmq3eDu1tyH25wbrJ1CU` and the earlier production runs are also CANCELED by the same rule). Production was not touched (DEC-18, DEC-27, DEC-49).
- Project Ignored Build Step (current): `[ "$VERCEL_ENV" = "production" ] && exit 0 || exit 1`. Previews still build. Note: `dpl_Dgk9…` (main, `f6ea482`) used `$VERCEL_GIT_COMMIT_REF = main`. The production branch config is still an open item.
- Wave 3 readiness: planning only. `staging/wave-3` was created from `main` at `b39eb19` (owner file "شكراً على إتمام"). Plan: `docs/WAVE3_PLAN.md` (43 pages, 3A/3B/3C-1..5, awaiting owner approval before 3A). Wave 2 remains PENDING_WAVE and not QA-signed (DEC-49). AT-03/04/05 stay PARTIAL until Wave 3 screens exist.
- This handoff note was first committed on `staging/wave-2` (`bba3dda`) and carried to `staging/wave-3`. `origin/main` was not changed, so the baseline SHA stays `b39eb19`.
- **Branch `staging/wave-3`** (from `b39eb19`). Last completed step: Wave 3 planning (analysis only, no code, no migration). Next exact step: owner reviews `docs/WAVE3_PLAN.md` and answers its section 8 questions. Then 3A-0 (read current columns, RLS and grants of the 34 Wave 3 tables). Stop before 3A until approved.
- Wave 3 scope check: DEC-64 W3 = 43 pages (M06 15, M08 9, M09 9, M10 10; AT-06, AT-07, AT-08). Verified against `PAGE_SPEC_MASTER_APPROVED_173.csv`.

## Wave 3 · Station 3B (branch `staging/wave-3`)
- Owner file 12 accepted 3A closed (`PENDING_WAVE`, `QA_SignOff` empty, DEC-49). DEC-75 recorded in `docs/PROJECT_DECISIONS.md`. `GAP-3A-DIRECT-SELECT` added to `docs/REQUIREMENTS_GAP_REGISTER.md` (OPEN, must close inside Wave 3).
- 3B built: 27 `wf_*` routes under `/api/v1/wf3/` (`web/app/api/v1/wf3/`), `lib/domain/wave3.ts` (refusal to status map), `lib/server/wf3.ts`. Strict zod, session-protected, `{ok:false}` never 200.
- oq-api extended (AT-06/07/08, M08, M09). Ungated: 69 PASS, 0 FAIL (`tests/evidence/oq-ungated/`). Gated `OQ-W3-20261230-2143` (SIMULATED): 89 PASS, 0 FAIL (`tests/evidence/oq-w3-gated/`).
- Gates: tsc 0, next build 0, smoke 33/33, DB suites 0 FAIL, AT-33 PASS, secret scan 0 hits.
- Privileges: 25 remaining Wave 3 tables have 0 direct `authenticated` privileges. Full report: `docs/WAVE3_3B_REPORT.md`.
- Station 3B commit `d205428` pushed to `staging/wave-3`. Vercel `dpl_3vooer34ooAjSzMUNSaNZRKAKoDF` (SHA `d205428`) is READY, branch alias assigned.
- Next: Station 3C-1, after the owner accepts the 3B report. Keep the token file (mode 600). Do not delete it until the owner says so.

## Wave 3 · Station 3C-1 (branch `staging/wave-3`)
- Owner file 13: 3B closed. 3C-1 built (six M06 pages). Full report: `docs/WAVE3_3C1_REPORT.md`. Stopped before 3C-3 (M10).
- Migration `0032_wave3_3c1_spec_screens.sql`: dry run (ROLLBACK) and live apply, both HTTP 201. Adds the AT-16 approval link gate, BR-03 overlap gate, QA-only limit writes, disable-not-delete, and `wf_list_*` read RPCs. S3A-12 unchanged (NO_LIMITS is checked first).
- Gates: DB `station3c1` 16/16; full DB suites 0 FAIL (oq_db_checks 36 PASS, 9 SKIPPED); smoke 33/33; oq-api ungated 69/0; gated 89/0; Playwright read-only 6/6 and with writes 11/11; tsc 0; next build 0.
- Live data: SIMULATED-3C1 rows created by the gated browser run. All three are disabled. None is approved or linked.
- Open: `GAP-3A-DIRECT-SELECT` (closes in 3C-2). New: `GAP-3C1-ANALYST-SCOPE`, `GAP-3C1-AUTH-APPROVER-READ`, `GAP-3C1-AUTH-DELEGATION`, `GAP-3C1-REG-REFERENCES`, `GAP-3C1-EFFECTIVE-EDIT`. DEC-76 recorded.
- Next: stop. Do not start 3C-3 until the owner accepts 3C-1. Keep the token file (mode 600). Do not delete it.

## Wave 3 · Station 3C-3 (branch `staging/wave-3`) · IN PROGRESS, not closed
- Owner file 14 authorised 3C-3 (M10, 10 pages). Owner file "شكراً على الشفاف (1).txt" set the order: verify 3C-1, register the new DB suite, commit, push. Then `0034` (not yet written) and the pages (not yet built).
- **Migration `0033_wave3_3c3_lab_reads.sql`** adds `wf_list_test_runs` and `wf_list_test_results` (role-checked; ANALYST limited to own assignments; EXECUTE for `authenticated` only). Order of events, corrected: a full `BEGIN ... ROLLBACK` dry run of 0033 ran first (HTTP 201, post-probe 0), then the live apply (HTTP 201). Earlier wording in this file said the dry run was not a full rollback test. That was wrong. `0033` is unchanged.
- **Suite** `tests/db/station3c3_tests.sql`: 5/5 PASS (S3C3-01..05). S3C3-01/02 build their own foreign-assignment fixture inside a rolled-back block, so the scope rule is really tested. Registered in `tools/run_db_suites.py`.
- **Full DB run after 0033** (`tests/evidence/w3-3c3/db_suites_run.json`): every suite 0 FAIL; station3c3 5/5; oq_db_checks 36 PASS, 9 SKIPPED (Demo scope), 0 FAIL. **AT-33 PASS** (`no_exposed_test_functions`). No leftover test routines in the live DB (checked: 0).
- **Migration `0034_wave3_3c3_lab_exec.sql`** (additive; does not change 0033): `eln_entries.run_id` (one ELN entry per run), unique `(entry_id, step_no)` on `eln_entry_steps`, `run_documents` link table (RLS on, no grants), and SECURITY DEFINER functions `wf_list_eln_entries`, `wf_record_eln_step`, `wf_list_qc_runs`, `wf_list_run_documents`, `wf_attach_raw_data`, `wf_list_deviations`, plus helper `wf_run_in_scope`. Reuses `eln_entries`, `eln_entry_steps`, `qc_runs`, `documents`, `deviations` as the brief requires. Only `run_documents` is new, because `documents` has no run link.
- 0034 rollback test: `tests/evidence/w3-3c3/rollback_0034.log`. Migration plus suite inside `BEGIN ... ROLLBACK`: station3c3 11/11. Post-rollback probe: 0 new columns, 0 tables, 0 functions, 0 harness routines left.
- 0034 applied live (HTTP 201). Full DB run after 0034 (`db_suites_run_0034.json`): every suite 0 FAIL; station3c3 11/11; oq_db_checks 36 PASS, 9 SKIPPED, 0 FAIL; AT-33 PASS.
- Gates so far: tsc 0 (`tsc.log`, `tsc_0034.log`), next build 0 (`next_build.log`, 3C-1 code unchanged since), secret scan 0 hits over 442 files (token values loaded, pattern check).
- Vercel `dpl_DDgqxC6HGT1mgt695ZEydpnh5mUR` (SHA `88a790e`): READY, branch alias assigned.
- **Still missing for 3C-3 close:** the 10 M10 pages (the DB layer for them is now in place via 0034); raw-data bytes upload (only metadata and hash are stored; no file storage bucket in this station); Playwright in `tests/evidence/w3-3c3/` for AT-03/04/05/06/08; oq-api gated and ungated runs; smoke; Vercel READY for the 3C-3 SHA; the close report. Do not start 3C-2.
- Keep the token file (mode 600). Do not delete it.
- **Batch 1 (DEC-72, pages built, browser-tested):** 5 M10 pages `PG-LES-MY-WORK`, `PG-LES-ASSIGNED`, `PG-LES-RUN`, `PG-LES-RESULTS`, `PG-LES-HISTORY` with loading states, routes `/api/v1/wf3/runs` and `/api/v1/wf3/runs/[id]/results`. Browser spec `web/tests/e2e/3c3/m10-lab-screens.spec.ts` (config `web/playwright.3c3.config.ts`), evidence `tests/evidence/w3-3c3/e2e-results.json`: 8 passed, 1 skipped (AT-05: no foreign assignment in demo data, so the foreign-start refusal is not yet proven in a browser). Gated write run (`RUN_MUTATING_OQ=1`): AT-03/04 start runs returned 201 for 3 own assignments; AT-08 retest from the UI sent `{}`; AT-06 result saved (HTTP 200) with HALF_UP and the owner-approved label. Bugs found by the browser run and fixed: duplicate headings; results form offered all tests and units (DB rejects with TEST_NOT_ON_ASSIGNMENT / unit mismatch), now limited to the assignment's test and unit; the unit select had no default, so it sent blank (DB requires the test's unit), now preselected and required. Procedural note: a stray `--list` run wrote `tests/evidence/oq-latest/e2e-results.json`; restored from git before commit. Demo data: the gated run created real RUNNING runs and results for demo analysts (not SIMULATED-tagged, since the UI has no tag field). Still open for 3C-3: `PG-LES-STEPS`, `ELN`, `RAW`, `QC`, `DEVIATION` (batch 2); `GAP-3C3-RAW-BYTES`; `DEC-77`; the `GAP-3C1-ANALYST-SCOPE` decision; full gates; close report.

## Wave 3 · Station 3C-3 · batch 2 and close report (current)
- **Status: 3C-3 NOT closed as specified.** Ten M10 pages routed. QC write and ELN templates/signing have no DB write function, and the deviation page has no capture form yet, so those screens are read-only with stated deferrals (`GAP-3C3-QC-WRITE`, `GAP-3C3-DEVIATION-CAPTURE`, `GAP-3C3-ELN-SIGN`). Needs a cumulative migration (ROLLBACK test first) for QC and ELN; deviation capture needs only a form (DB function `wf_create_deviation` exists). Owner decision on the scope.
- Full report: `docs/WAVE3_3C3_REPORT.md` (AT status, gates, demo-record IDs, deferrals). Batch 1 pushed `d4cd371`, Vercel READY.
- Gates (batch 2): tsc 0; next build 0; smoke 33/33; DB suites exit 0, 0 FAIL, AT-33 PASS; oq-api ungated PASS 69 / PARTIAL 2 / FAIL 0; oq-api gated PASS 89 / PARTIAL 2 / FAIL 0; Playwright gated 16 passed + 1 skipped (AT-05), ungated 10 passed + 7 skipped; `oq-latest` untouched.
- AT status: AT-03 PASS (positive path); AT-04 PARTIAL; AT-05 PARTIAL; AT-06 PASS; AT-07 PARTIAL (OOS not proven in browser); AT-08 PASS for the `{}` body.
- `DEC-77` recorded. `GAP-3C1-ANALYST-SCOPE` assessed and kept OPEN (ANALYST has no spec read path; `spec_version_id` does not narrow reads).
- Gated demo records are not deleted (DEC-09); IDs in report section 7. Batch 2 test text carries `SIMULATED-3C3`.
- Stopped before 3C-2 (M06 quality, `GAP-3A-DIRECT-SELECT`).

## Station 3C-2 (M06 Quality): built and gated, not closed
- Nine `/qlt/` pages, migration `0035` (4 read RPCs, closes `GAP-3A-DIRECT-SELECT`), 4 GET routes, dashboards moved to `apiGet`. Report: `docs/WAVE3_3C2_REPORT.md`.
- Gates: tsc 0, next build 0, smoke 33/33, DB suites 0 FAIL, browser read smoke 20/20 (qa + analyst), secret scan 0 real hits. `f854557` Vercel READY.
- Open: page content and write paths not exercised (no OOS data); 34-table list still undefined; `GAP-3C3-QC-WRITE`; QA review decision deferred; `GAP-3C1-ANALYST-SCOPE` open.
- Stop point: 3C-4 not started.

## Merge status to main (owner file 27, DEC-92)
- **Merge done:** `staging/wave-4` (`9796693`) merged into `main` as `13871b2` (no force, no code or migration change). `origin/main` = `13871b2`.
- **Vercel production for `13871b2`: BLOCKED.** Deployment `dpl_J9277RuZLpAmXigvRgidvyiRPn21` ended **CANCELED** with the project's Ignored Build Step (`[ "$VERCEL_ENV" = "production" ] && exit 0 || exit 1`, which exits 0 and skips the build for production). The owner said not to change that step, so it is unchanged. Earlier `main` deployments (`a571026`, `1726bc6`, `f6ea482`, and others) were also CANCELED by the same step.
- **Not done because the READY gate failed:** `/coa/verify` read check on the `main` deployment; creation of `staging/wave-5`; `docs/WAVE5_PLAN.md`.
- **Owner decision needed:** (a) approve a one-time production build for `13871b2` (for example a manual production redeploy in the Vercel dashboard), or (b) approve a change to the Ignored Build Step. Then re-verify `READY` and the read checks, and proceed with the Wave 5 plan.

## Wave 6 · Station 6C-2 (M20 Offline, 8 screens) · built and gated, stop point
- Screens: `PG-OFF-STATUS`, `CACHE`, `DRAFTS`, `QUEUE`, `CONFLICTS`, `FAILED`, `HISTORY`, `POLICY` (`web/app/[locale]/off/*`), all on `/api/v1/wf6/` only. Registered in `web/lib/w1/pages.ts` and `web/lib/nav.ts`; `web/lib/modules.ts` unchanged (as in 6C-1). Manifest 160 IMPLEMENTED / 13 SPECIFIED (`SIMULATED-6C2`).
- IndexedDB layer: `web/lib/offline/idb.ts`. Blocked operations refused client-side with `OFFLINE_OPERATION_PROHIBITED`, never stored.
- No migration (`0001–0058` untouched). `T-APP-13` stays on `PG-VAL-PROJECT`.
- Evidence (`tests/evidence/w6-6c2/`): browser matrix 192/192; flow tests 4/4; smoke 33/33; `run_db_suites` 0 FAIL; OQ API ungated 69/0, gated 89/0; secret scan 0 hits.
- Gaps: GAP-6C2-01..14 (`docs/REQUIREMENTS_GAP_REGISTER.md` §5). None fixed in 6C-2. GAP-6C2-11 (policy save form vs QA_OFFICER-only DB write) needs owner triage.
- **Stop point:** report `docs/WAVE6_6C2_REPORT.md` is shared. 6C-3 not started and not merged with 6C-2.
