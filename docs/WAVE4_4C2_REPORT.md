# Wave 4 Station 4C-2 close report (M12: CoA builder, versions, revoke, public verify)

Status: **built and tested, PENDING OWNER REVIEW.** Wave 4 stays `PENDING_WAVE`; `QA_SignOff` is empty (DEC-49). Decision record: DEC-88 in `docs/PROJECT_DECISIONS.md`. Tag for all tests: `SIMULATED-4C2`.

## 1. Scope delivered

| Item | Result |
|---|---|
| Pages | `/coa/builder` (issue), `/coa/versions` (list and details), `/coa/revoke` (revocation history and revoke), `/coa/verify` (public, no login). `ar` (RTL) and `en` (LTR). |
| States | Loading (`coa/loading.tsx`), empty, error, blocked (`OOS_OPEN`, `REAUTH_REQUIRED`, `COA_ACTIVE_LOCK`), standard Forbidden for excluded roles. |
| One-time key | Shown once at issue, with copy and a warning, plus immediate PDF download via `?token=`. Never in the list or details. Only the SHA-256 is stored. |
| PDF | Later download from details without `?token=`. |
| Public verify | Auto-check from `?token=` and manual entry. Shows only seven fields: `status`, `certificate_no`, `version_no`, `issued_at`, `revoked_at`, `content_hash_prefix`, `verified_at`. States: Valid, Revoked (with `revoked_at`), Not Found, 422 input error. |
| Registration | `web/lib/w1/pages.ts` (`PG-COA-BUILDER`, `PG-COA-VERSIONS`, `PG-COA-REVOKE` role-gated; `PG-COA-VERIFY` public), `web/lib/nav.ts`, `web/lib/modules.ts` (certificates module: six cert roles), `web/proxy.ts` (`/coa/verify` public), `web/lib/page-manifest.json` (four entries set to IMPLEMENTED, SIMULATED-4C2; four-line diff). |
| Shared code | `web/lib/w4/coa.ts` (local `T` helper; no `@/lib/w1/core` import, which pulls `next/headers` into client components), `web/components/w4/CoaIssue.tsx`, `CoaRevoke.tsx`, `CoaVerify.tsx`. |
| Role gate | Excluded roles (SUPER_ADMIN, ANALYST, TRAINING_COORDINATOR, TECH_REVIEWER) get the standard `Forbidden` (`web/app/[locale]/dashboard/m/[module]/page.tsx`), not `module_error`. |
| Service role | Only in `web/lib/server/wf4.ts`, which imports `server-only` (T-APP-17, DEC-87). |

## 2. Database

- **No new migration.** 4C-2 uses the existing CoA functions (0040, 0042) and the 0043 review reads. No `0001`–`0043` file was edited. `0044` was not needed; if a later change needs it, it will get a dry run in `BEGIN…ROLLBACK` first.
- **Suite:** `tests/db/station4c2_tests.sql` (`run_station4c2_db_tests`, 15 checks, helper `s4c2_as`), registered as key `station4c2` in `tools/run_db_suites.py`. 15/15 pass.
- **No direct `authenticated` table grants** were added for 4C-2.

## 3. Browser evidence (tag `SIMULATED-4C2`)

| Spec | Result | Evidence |
|---|---|---|
| `web/tests/e2e/w4-4c2/coa-flow.spec.ts` (AT-07 M12, AT-11 cycle, AT-12 public verify) | **20/20 steps, PASS** (final run, final build) | `coa_flow_4c2.json`, `playwright_4c2_flow.log`, `fixtures_4c2.json` |
| `web/tests/e2e/w4-4c2/role-matrix.spec.ts` (10 personas × 5 pages × `ar`/`en`) | **100 rows, 0 mismatches, 0 `/rest/v1/` requests**, PASS (final build) | `role_matrix_4c2.json`, `playwright_4c2_matrix.log` |

Coverage in the flow:
- **AT-07 M12:** issue blocked by open OOS (`OOS_OPEN`, HTTP 422).
- **AT-11 cycle:**
  - refusal without re-auth (`REAUTH_REQUIRED`, HTTP 401);
  - issue with signature meaning, returning `CoA-YYYY-NNNNNN` (final run `CoA-2026-000015`), a 64-character SHA-256, and the one-time key (HTTP 201);
  - PDF via `?token=` starts with `%PDF-`;
  - list and details do not contain the key;
  - `COA_ACTIVE_LOCK` (HTTP 409) on a result edit;
  - revoke refused for reason under 15 characters (`REASON_REQUIRED`, HTTP 422) and for a missing password;
  - revoke succeeds with ≥15 characters, password and signature;
  - repeat revoke gives `ALREADY_REVOKED` (HTTP 409).
- **AT-12 (no login):** Valid with the seven fields; Not Found; Revoked with `revoked_at`; empty key gives 422. Zero `/rest/v1/` requests.

Role matrix results (`ar` and `en` identical):

| Page | Rendered | Forbidden |
|---|---|---|
| `/coa/builder`, `/coa/revoke` | AUTH_APPROVER, QA_OFFICER, LAB_DIRECTOR, AUDITOR (8 of 20 rows) | 12 rows (other six personas) |
| `/coa/versions`, `/dashboard/m/certificates` | the six cert roles | 8 rows (excluded roles) |
| `/coa/verify` (public, all personas) | 20 of 20 | 0 |

`SUPER_ADMIN` (BR-11) and the derived roles (DEC-58) are blocked from issue and revoke.

Note on the runs: the first flow run (`CoA-2026-000013`, fixture `SIMULATED-4C2-20261231224649`) and the first matrix run were made before the final `next build`. No source changed between those builds, only `page-manifest.json` (four status strings). Both specs were re-run on the final build and pass. One re-run of the flow failed before any app code ran, because the background shell did not load the Supabase token (`SUPABASE_ACCESS_TOKEN`). It was re-run with the environment loaded and passed. The CoA number sequence has a gap (000014) that was not investigated.

## 4. Gates (DEC-72)

| Gate | Result | Evidence |
|---|---|---|
| Port 3000 killed by pid before the gate run | Done. `next start` (`website-fcc9347a`, pid 628222) stopped; port 3000 confirmed free (0 listeners); rebuilt; one clean server started for the gates. | Process log |
| `tsc --noEmit` | exit 0, no output | `tsc_4c2.log` |
| `next build` | exit 0 (final) | `next_build_4c2_final.log` (`next_build_4c2.log` is the earlier passing build) |
| Smoke | **33/33 passed** (T-APP-17 PASS) | `smoke_4c2.log` |
| DB suites (all listed suites) | 0 failures. `station4c2` 15/15. `rls` 25/25, `integrity_and_wave1` 64/64, `wave2` 31/31, `station2c` 16/16, `station2c2` 4/4, `station2c3` 4/4, `station2c4b` 5/5, `station3a` 13/13, `station3c1` 16/16, `station3c3` 11/11, `station3c2` 7/7, `station3c4` 14/14, `station3c5` 14/14, `w3close` 5/5, `station4a` 40/40, `oq_db_checks` 36 pass, 0 fail. AT-33 and derived-roles checks PASS (`derived_roles_no_approve_sign`, `import_blocks_regulated_entities`, `no_exposed_test_functions`). | `db_suites_4c2.json`, `db_suites_4c2.log` |
| `oq-api` ungated | PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0 (same as 4C-1) | `oq_api_ungated.log`, `oq_api_ungated.json` (`--out` under `tests/evidence/w4-4c2/`) |
| `oq-api` gated (`RUN_MUTATING_OQ=1`) | PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0 (same as 4C-1) | `oq_api_gated.log`, `oq_api_gated.json` |
| Playwright | Flow 20/20; role matrix 100/100 | §3 |
| Secret scan | **0 hits** across 777 text files; 14 demo and test passwords checked silently (values not printed). Patterns: service-role key, JWT service-role claim, publishable and secret key literals, GitHub PAT, private key block, access token, Vercel token. | `secret_scan_4c2.log` |
| `git status` | Protected trees untouched: `oq-latest`, `1C`, `2026-12-28`, wave 2/3 evidence, `w4-4a`, `w4-4b`, `w4-4c1`. No change to migrations `0001`–`0043`. | `git status --short` |

The secret scan script is kept at `/home/user/work/secret_scan.py` (outside the repo). Its file set is broader than the 4C-1 scan (68 files), so the counts are not comparable.

## 5. Non-deleted `SIMULATED-4C2` IDs (DEC-09, nothing deleted)

- Fixture tag `SIMULATED-4C2-20261231231116` (final run): samples `8cdd1c09-872a-4af1-9fa3-ad7a793e450e` (A), `8f596898-813a-48b0-b903-ccc0101cfd77` (B), `0a04cb9b-418d-4424-a1c5-28e40ebfd231` (C). Unit `b218173f-802a-4054-9aa4-82bad7e8d442`; test definition `90347eec-8a81-4dd6-b52d-6cf2e97b41d9`.
- CoA numbers: `CoA-2026-000013` (first run, revoked), `CoA-2026-000015` (final run, revoked).
- Fixture tag `SIMULATED-4C2-20261231224649` (first run): kept in the database. Its sample IDs were in `fixtures_4c2.json`, which the final run overwrote; the tag and DB rows remain.

## 6. Acceptance status (no change to PASS claims)

- AT-07 and AT-09 to AT-12: **not PASS**. Browser proof for AT-07 M12, AT-11 and AT-12 now exists (4C-2), but these are closed only at wave 4 close after 4C-3.
- AT-10: PARTIAL until M15 (wave 5).

## 7. Gaps

Closed in this station (DEC-88):
- `GAP-W4-AMEND-REREVIEW`: intended GxP behaviour (owner directive 22).
- `GAP-W4-EXEC-CERT-ROLE`: six certificate roles confirmed (owner directive 22); 4C-2 gives excluded roles the standard Forbidden state.
- `GAP-3A-DIRECT-SELECT`: live privilege check. `authenticated` and `anon` have no SELECT on `oos_cases`, `deviations`, `capa_actions`, `quality_events`, `calculation_versions`. `units_of_measure` keeps `authenticated` SELECT as the documented reference exception.

Open (not closed by 4C-2):
- `GAP-W4-PDF-ARABIC`: the CoA PDF is in English.
- `GAP-W4-COA-STORAGE` (pre-production blocker): no private bucket for the signed PDF.
- `GAP-W4-COA-QR-TOKEN`: the QR carries the key only when the caller passes `?token=`.
- `GAP-W4-SHELL-H1` (low, deferred): duplicate `h1`.
- `GAP-W4-REVIEW-EMPTY-STATE` (low, deferred).
- `GAP-W4-AUTH-FLAKE`: no claim that it is fixed.
- Pre-production blockers, none blocks 4C (DEC-87 §4): `GAP-W4-TOKEN-ENTROPY`, `GAP-W4-RESULT-FIXTURE-DELETE`, `GAP-W4-MFA-DEMO-ENROLLMENT`, `GAP-W4-VERIFY-RATE-LIMIT`, `GAP-W4-CRED-EXPOSURE`.
- `require_mfa_aal2` stays `false` in the demo.

Also noted, not changed here: six `rendered_invalid_link_error` rows on `PG-REV-SIGN` in the 4C-1 matrix (QA_OFFICER, TECH_REVIEWER, AUTH_APPROVER; `ar` and `en`). These are the expected empty state: the personas reached `/rev/sign` without a sign link, and the page shows its invalid-link message.

## 8. Delivery

- Commit and push only to `origin/staging/wave-4` (no force). `origin/main` stays `a571026`. No change to `main` or to the Ignored Build Step.
- Vercel READY for the pushed SHA: recorded in `docs/SESSION_HANDOFF.md` once confirmed.

## 9. Stop

Stop here. 4C-3 (M14 reports, 10 screens) starts only after owner review of this report.
