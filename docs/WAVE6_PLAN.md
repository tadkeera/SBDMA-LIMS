# Wave 6 · Plan

Status: **6A-0 in progress. Planning only.** Migration `0048` and all Wave 6 application code are NOT authorised. Owner approval is needed after the 6A-0 close report.

Base: `origin/main` at `a80ce52` (includes the Wave 5 unified close, DEC-100). Branch: `staging/wave-6`.

## 1. Scope

Wave 6 builds the 33 screens that have no registration yet, plus the Wave 6 items from the Wave 5 close.

| Module | Screens | Page IDs |
|---|---|---|
| M17 Registry | 4 | `PG-REG-SOURCES`, `PG-REG-EDITIONS`, `PG-REG-REFS`, `PG-REG-LICENSE` |
| M18 AI | 7 | `PG-AI-CHAT`, `PG-AI-SEARCH`, `PG-AI-SOURCES`, `PG-AI-PDF`, `PG-AI-OOS`, `PG-AI-INSIGHTS`, `PG-AI-FEEDBACK` |
| M19 Resources | 1 | `PG-RES-USAGE` |
| M20 Offline | 8 | `PG-OFF-STATUS`, `PG-OFF-CACHE`, `PG-OFF-DRAFTS`, `PG-OFF-QUEUE`, `PG-OFF-CONFLICTS`, `PG-OFF-FAILED`, `PG-OFF-HISTORY`, `PG-OFF-POLICY` |
| M21 Validation | 13 | `PG-VAL-PROJECT`, `PG-VAL-URS`, `PG-VAL-FS`, `PG-VAL-DS`, `PG-VAL-RISK`, `PG-VAL-TRACE`, `PG-VAL-PROTOCOLS`, `PG-VAL-IQ`, `PG-VAL-OQ`, `PG-VAL-PQ`, `PG-VAL-EVIDENCE`, `PG-VAL-CHANGE`, `PG-VAL-SUMMARY` |

Total: **33**. Note: the session memory said M18 ×6. The spec lists 7 M18 screens. The total is unchanged.

Source of truth: `docs/PAGE_SPEC_MASTER_APPROVED_173.csv` (approved). Routes: `/[locale]/reg/…`, `/[locale]/ai/…`, `/[locale]/res/usage`, `/[locale]/off/…`, `/[locale]/val/…`.

## 2. Status targets

| Point | IMPLEMENTED | SPECIFIED |
|---|---|---|
| `main` at `a80ce52` (before 6A-0) | 46 | 127 |
| After 6A-0 verified retag (W1–W3, 94 screens) | 140 | 33 |
| After Wave 6 (target) | 173 | 0 |

The 6A-0 retag is in `web/lib/page-manifest.json` on `staging/wave-6` (94 status lines). Evidence: `tests/evidence/w6-6a0/manifest_w1_w3_audit.json`. Details: `docs/WAVE6_6A0_GAP_NOTE.md`.

## 3. Stations

| Station | Content | Status |
|---|---|---|
| 6A-0 | Read-only planning, gap audit, verified manifest retag (W1–W3), this plan, GAP note | In progress on `staging/wave-6` |
| 6A | `0048` (`GAP-5C3-IMPORT-SAMPLES-DB`), then the import samples DB work | **Blocked.** Needs owner authorisation after 6A-0 close |
| 6B… | Remaining Wave 6 screens and integrations, in station order to be set in the 6A-0 close report | Not planned in detail yet |

Each station needs its own owner instruction. No station starts until the previous one closes.

## 4. Rules that still apply

- No app code, DB change, or migration in 6A-0.
- No new `SIMULATED` rows (DEC-09). Existing `SIMULATED` records are kept.
- `QA_SignOff` stays empty (DEC-49).
- `T-APP-17` wording is unchanged. `docs/AT_COVERAGE_MAP_WAVE3.csv` is unchanged.
- `Ignored Build Step` is not changed. No Vercel settings change. No manual production deploy.
- Push only to the branch named in the directive (`origin/staging/wave-6` for 6A-0).
- Credential files are never read or printed. Only `stat` (mode 600) is allowed.
- Playwright mutating tests and `http_5b` are not rerun.
- `require_mfa_aal2 = false` (live, `public.wave4_controls`, checked read-only in 6A-0).
- Seven deferred 5C-2 gaps stay open. `GAP-5C3-LAB-DIRECTOR-M24` stays open, fail-closed. `GAP-5C3-DEPT-MANAGER-POSITIVE` stays low and deferred.

## 5. Acceptance at Wave 6 close (proposed)

- AT-14 and AT-34 move from PARTIAL only when M21 (`PG-VAL-EVIDENCE`, `PG-VAL-OQ`) and `GAP-W5-PROD-BACKUP-RPO-RTO` are proven.
- All 33 W6 screens registered in `pages.ts` and tagged IMPLEMENTED only with station proof.
- `tsc --noEmit`, `next build`, and secret scan (0 hits) pass on the wave branch.

## 6. Open decisions for the owner

1. Authorise `0048` and station 6A after the 6A-0 close report.
2. Decide the pre-production blockers list in WAVE5_CLOSE_REPORT §7.1 (approved in DEC-100; owner action items remain: MFA enrolment, token entropy, credential rotation, backup RPO/RTO, CoA bucket, rate limit store, login-failed capture, user writes, session recording, fixture delete).
