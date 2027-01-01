# Wave 6 · Station 6A-0 · Gap note

Status: read-only planning and manifest reconciliation. No app code, no migration, no `SIMULATED` rows. Branch `staging/wave-6`, cut from `origin/main` at `a80ce52`.

## 1. Merge record (DEC-100)

- `staging/wave-5` was merged into `main` by fast-forward. `origin/main` moved `bde3718..a80ce52`. No force push.
- `origin/staging/wave-5` is also at `a80ce52`.
- The Vercel state of `a80ce52` was not checked in this station. The production deploy for `main` is expected to be CANCELED by the Ignored Build Step (DEC-93). This is intended.

## 2. Manifest reconciliation (owner option 2, DEC-100)

Scope: the 94 registered-but-SPECIFIED screens from `web/lib/w1/pages.ts`. The audit label "Wave N" is only a grouping by manifest module for the tag text (W1 24, W2 34, W3 36); it is not a change to the wave assignment.

Rule: a screen is retagged only if (a) the manifest route equals the `pages.ts` route, and (b) `web/app/[locale]/<route>/page.tsx` exists and has a default export.

Result: **94 of 94 passed. 94 retagged. 0 left as-is.**

Evidence: `tests/evidence/w6-6a0/manifest_w1_w3_audit.json`.

Diff: `web/lib/page-manifest.json` changed by exactly 94 `status` lines. No other line changed, and no IDs or other fields changed. The file's original formatting is kept.

Tag used: `IMPLEMENTED (Wave N, file-verified in 6A-0; no station record, not browser-tested in this audit)`.

Status distribution:

| | Before (`main`) | After (this branch) |
|---|---|---|
| IMPLEMENTED | 46 | 140 |
| SPECIFIED | 127 | 33 |
| Total | 173 | 173 |

The 140 equal the 140 registered screens in `pages.ts` (W1 24, W2 34, W3 43, W4 18, W5 21). The 33 remaining SPECIFIED are the W6 screens, which have no route registration yet.

Caveat: this retag records that the route file exists and exports a page. It is not a browser test and does not prove behaviour. The earlier Wave 1 to 3 station records remain the evidence for behaviour.

## 3. Gaps carried into Wave 6

| Gap | Severity | Wave 6 note |
|---|---|---|
| `GAP-5C3-IMPORT-SAMPLES-DB` | Medium | Moves to 6A, `0048`. Blocked until the owner authorises `0048`. |
| `GAP-5C3-LAB-DIRECTOR-M24` | Low | Stays open. Fail-closed (DEC-36). Waits for lab confirmation. |
| `GAP-5C3-DEPT-MANAGER-POSITIVE` | Low | Deferred test gap. |
| `GAP-W5-0046-LOG` | Low | Accepted as a historical documentation gap (DEC-100). Do not re-run `0046`. Do not back-date logs. |
| `GAP-W5-PROD-BACKUP-RPO-RTO` | High | Open. Gates AT-14. Free plan has no PITR. |
| `GAP-W4-MFA-DEMO-ENROLLMENT` | High | Open. `require_mfa_aal2` is `false` (see §4). |
| `GAP-W4-TOKEN-ENTROPY` | High | Open. About 122 bits, not 256. |
| `GAP-W4-CRED-EXPOSURE` | High | Open. Owner decision on rotation. |
| `GAP-W4-COA-STORAGE` | Medium | Open. Deferred. No private bucket decided. |
| `GAP-W4-VERIFY-RATE-LIMIT` | Medium | Open. In-memory limit per instance. |
| `GAP-W5-LOGIN-FAILED-CAPTURE` | Medium | Open. Pre-production. |
| `GAP-W5-USER-WRITES` | Medium | Read-only in Wave 5. Pre-production decision. |
| `GAP-5C1-SESSION-NOT-RECORDED` | Medium | Open. Pre-production blocker (DEC-97). |
| `GAP-W4-RESULT-FIXTURE-DELETE` | Low | Open. DELETE on `test_results` not blocked. |
| `GAP-5C2-DOC-UPLOAD`, `GAP-5C2-NEW-DOCUMENT`, `GAP-5C2-USER-PICKER`, `GAP-5C2-MY-ASSIGNMENTS`, `GAP-5C2-WORKFLOW-WRITE`, `GAP-5C2-DOC-LABEL-SYNC` | Deferred | Stay open (5C-2 deferred set). |

The ten pre-production blockers in WAVE5_CLOSE_REPORT §7.1 are approved as the pre-production list (DEC-100). `GAP-5C2-SELF-REVIEW` is closed (DEC-98).

## 4. `require_mfa_aal2` storage location (read-only check)

- Defined in migration `0040`: `public.wave4_controls`, key `require_mfa_aal2`, default `'false'`. The check reads this row, which is the one the code reads.
- Live read-only query on project `fuibcbzujdhrbwrnkzxu` (SBDMA-LIMS): one row, `require_mfa_aal2 = false`.
- The WAVE5_CLOSE_REPORT §7.1 note said the key was not found in `public.system_settings`. That was the wrong table. The correct location is `public.wave4_controls`. The report's wording is left unchanged (historical), and this note is the correction.
- The control stays `false`. Turning it on requires MFA enrolment first (`GAP-W4-MFA-DEMO-ENROLLMENT`, DEC-16).

## 5. Corrections to the Wave 6 inventory

- The session memory listed M18 as ×6. The approved spec has **7** M18 screens: `PG-AI-CHAT`, `PG-AI-SEARCH`, `PG-AI-SOURCES`, `PG-AI-PDF`, `PG-AI-OOS`, `PG-AI-INSIGHTS`, `PG-AI-FEEDBACK`. The total is still 33 (M17 4, M18 7, M19 1, M20 8, M21 13).
- The 33 W6 screens are all SPECIFIED in the manifest and all unregistered in `pages.ts`.

## 6. Not done in 6A-0

- No `0048` migration, no Wave 6 application code, no route files, no `pages.ts` registration.
- No Playwright run, no `http_5b`, no new `SIMULATED` rows.
- Credentials were not read or printed.
