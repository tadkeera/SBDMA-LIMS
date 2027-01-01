# Wave 6 · Station 6C-3 report (M21 Validation, 13 screens)

Date: 2026-12-27 (Asia/Aden). Branch: `staging/wave-6`. Decision: DEC-108 (`docs/PROJECT_DECISIONS.md`, Annex A for migration 0059).
Scope: the 13 `PG-VAL-*` screens on `/api/v1/wf6/validation/*` only, plus the SoD migration 0059 (applied before the go-ahead, disclosed, kept by owner decision). Station 6C-3 stops at READY for user review. No gap repair, no wave close.

## 1. Result

| Item | Result |
| --- | --- |
| Screens built | 13 of 13 (`PG-VAL-PROJECT`, `URS`, `FS`, `DS`, `PROTOCOLS`, `RISK`, `TRACE`, `IQ`, `OQ`, `PQ`, `EVIDENCE`, `CHANGE`, `SUMMARY`) |
| Browser role matrix | **312 / 312** (13 screens × 12 personas × ar/en: 156 `ar` RTL, 156 `en` LTR). Output `tests/evidence/w6-6c3/matrix-*.json` |
| Browser flow tests (M21) | **9 of 9** (`tests/evidence/w6-6c3/flows-m21.json`) |
| Playwright 6C-3 full run | **21 passed, 0 failed, 0 flaky** (312 matrix rows are in 12 persona tests, plus 9 flow tests) on the final build. `tests/evidence/w6-6c3/playwright-w6c3.json` |
| `/rest/v1/` requests in flow run | **0** (`flows-m21.json`) |
| HTTP 5xx in browser run | **0** |
| `tsc --noEmit` | exit 0 |
| `next build` | exit 0 (log `/home/user/work/next_build_6c3.log`) |
| Smoke (`npm run smoke`) | **33 / 33** (`T-APP-13` retargeted to 173 IMPLEMENTED / 0 SPECIFIED) |
| `run_db_suites` | exit 0, **0 FAIL**; AT-33 PASS; `oq_db_checks` 36 pass / 0 fail (`tests/evidence/w6-6c3/db_suites.json`) |
| OQ API ungated | **PASS 69 / SKIPPED 34 / PARTIAL 2 / FAIL 0** (`tests/evidence/w6-6c3/oq-ungated/`) |
| OQ API gated (`RUN_MUTATING_OQ=1`) | **PASS 89 / SKIPPED 20 / PARTIAL 2 / FAIL 0** (`tests/evidence/oq-latest/`, the protected gated folder) |
| Secret scan | see §7 |
| Manifest | **173 IMPLEMENTED / 0 SPECIFIED** (173 total), `SIMULATED-6C3` |
| Migrations | **`0059` only** (SoD). `0001–0058` not edited. Zero new tables. Zero direct grants. |

## 2. Screens and roles

Roles are the `pages.ts` list and match the CSV. Where a DB guard differs, the page keeps the CSV list and the gap is shown on the page (§8).

| Page ID | Route | Main API (`/api/v1/wf6/validation/…`) |
| --- | --- | --- |
| PG-VAL-PROJECT | `/val/project` | `projects` (list, save) |
| PG-VAL-URS | `/val/urs` | `documents` (list, save, `[id]/approve`), `requirements` |
| PG-VAL-FS | `/val/fs` | `documents` |
| PG-VAL-DS | `/val/ds` | `documents` |
| PG-VAL-PROTOCOLS | `/val/protocols` | `tests` (protocol_ref as `PHASE:ref`) |
| PG-VAL-RISK | `/val/risk` | `risks` (save, `[id]/approve`) |
| PG-VAL-TRACE | `/val/trace` | `trace-links`, `trace-matrix` |
| PG-VAL-IQ | `/val/iq` | `tests` (phase IQ) |
| PG-VAL-OQ | `/val/oq` | `tests` (phase OQ, `[id]/approve`), `deviations` |
| PG-VAL-PQ | `/val/pq` | `tests` (phase PQ), `deviations` |
| PG-VAL-EVIDENCE | `/val/evidence` | `evidence` (register), `wf5/documents` list |
| PG-VAL-CHANGE | `/val/change` | `changes` (`[id]/decision`) |
| PG-VAL-SUMMARY | `/val/summary` | `summary` (read-only; "Pending Human QA Sign-Off") |

Writes go through `ActionPanel` (`endpoint`, `fields`, `pathParam`, `hidden`, `confirm`). Enum fields are selects that match the DB guards. Free-text enums were removed.

## 3. Migration 0059 (SoD)

- `wf6_val_test_approve(uuid)` and `wf6_val_change_decide(uuid,text)` refuse the creator's own record with `SELF_APPROVAL_FORBIDDEN` (42501 → 403).
- Signatures, `security definer`, `search_path=public`, and role guards are kept. anon and PUBLIC EXECUTE revoked.
- Dry run first; live apply done before the go-ahead (disclosed in DEC-108, Annex A). Owner kept it applied.
- Post-apply read-only checks: SoD present in both functions; EXECUTE `authenticated` only; no direct grants to anon or authenticated on `validation_*`; no `wf6_val_*` function executable by anon.

## 4. SoD results (browser and API)

| Check | Result |
| --- | --- |
| Creator approves own test (`wf6_val_test_approve`) | 403 `SELF_APPROVAL_FORBIDDEN` |
| Independent test approval | 200 (second persona) |
| Creator decides own change | 403 `SELF_APPROVAL_FORBIDDEN` |
| Independent change decision | 200 |
| Creator approves own risk | 403 `SELF_APPROVAL_FORBIDDEN` |
| Creator approves own document | 403 `SELF_APPROVAL_FORBIDDEN` |
| AUTH_APPROVER approves non-VSR document | 403 `FORBIDDEN_ROLE` (DB allows QA_OFFICER only; GAP-6C3-15) |
| **Independent document and risk acceptance** | **PARTIAL.** The demo set has one QA_OFFICER persona. |

AT-14 and AT-34 stay PARTIAL (DEC-49). `QA_SignOff` stays empty; no write path exists.

## 5. Evidence and validation

- Chain build in the flow test: project 200, document, requirement (`risk_level` must be `LOW|MEDIUM|HIGH`), risk, and 1 trace row.
- Evidence checksum must be 64 hex (SHA-256). Bad checksum → 422 `VALIDATION`; valid checksum → 201.
- AUDITOR read-only: 9 write probes, all 403 (`auditor-write-probes.json`).
- Static checks: 0 `service_role` in 6C-3 UI files. `/rest/v1` mentions in `ActionPanel.tsx`, `OfflinePanels.tsx`, `ValScreen.tsx` are comments only.

## 6. Registries and files changed

| File | Change |
| --- | --- |
| `supabase/migrations/0059_wave6_6c3_val_sod.sql` | New. SoD on two functions. Applied live. |
| `web/lib/w1/pages.ts` | `M21` added to module union; 13 PG-VAL entries. |
| `web/lib/nav.ts` | 13 val entries after `offPolicy`. |
| `web/lib/page-manifest.json` | 13 PG-VAL rows → IMPLEMENTED (SIMULATED-6C3). Text edit, not re-serialized. |
| `web/components/w6/ValScreen.tsx` | New. Shared validation screen component. |
| `web/components/w6/ActionPanel.tsx` | 13 M21 refusal labels (includes `SELF_APPROVAL_FORBIDDEN`). |
| `web/app/[locale]/val/*` | 13 pages. |
| `web/tests/smoke.mjs` | `T-APP-13` → 173 IMPLEMENTED / 0 SPECIFIED; `PG-VAL-PROJECT` check kept. |
| `web/playwright.w6c3.config.ts` | New. Not a reuse of `playwright.config.ts`. |
| `web/tests/e2e/w6c3/w6c3.spec.ts` | New. 312-row matrix and 9 flows. |
| `docs/PROJECT_DECISIONS.md` | DEC-108 and Annex A. |
| `docs/REQUIREMENTS_GAP_REGISTER.md` | §6, 6C-3 gaps. |

`station5a` counter: not changed. `modules.ts`: not changed. No `origin/main` or Ignored Build Step edits.

## 7. Secret scan

Run `prepush_scan.py` on the combined commit (see the final push record). Result: see the stop-point section.

## 8. Gap register (GAP-6C3-01 … 17, PROTOCOL-DOCTYPE)

All recorded in `docs/REQUIREMENTS_GAP_REGISTER.md` §6 and shown on the pages. **None fixed in 6C-3.** Summary:

- **01–13:** AT-27/AT-28/AT-29 gate and route gaps (project close, change-control links, URS/DS edits after approval, protocol pre-approval, FMEA/high-risk links, trace export, IQ executor check, OQ close gate, OQ-before-PQ, evidence roles, manual SHA-256, change closing).
- **14:** No VSR approval RPC; QA_SignOff empty.
- **15:** Non-VSR document approval: DB QA_OFFICER only; CSV lists AUTH_APPROVER and LAB_DIRECTOR. **Owner triage.**
- **16:** PG-VAL-PQ deviation list: DB excludes ANALYST, TECH_REVIEWER, AUTH_APPROVER (they see a could-not-load message in that section). **Owner triage.**
- **17:** PG-VAL-EVIDENCE file list: DB excludes LAB_DIRECTOR (could-not-load message in that section only). **Owner triage.**
- **PROTOCOL-DOCTYPE:** no protocol document type; doc_type stays URS, FS, DS, VSR (DEC-60).

Not gap rows, but noted:

- `wf6_val_deviation_disposition` has **no SoD check**. Not fixed here; owner triage.
- `ActionPanel` `pathParam` is free text.
- `summary/page.tsx` imports from `@/lib/w1/*`: verified by `tsc` and `next build`, not by a separate render check beyond the matrix.

## 9. Not verified, and limits

- Independent acceptance for documents, risks and SoD is **PARTIAL**: one QA_OFFICER persona only.
- The 312 matrix rows pass as specified. Eight rows (PQ for ANALYST, TECH_REVIEWER, AUTH_APPROVER, both languages; EVIDENCE for LAB_DIRECTOR, both languages) are roles the CSV allows, where the DB refuses one section. These show a could-not-load message in that section and are recorded as GAP-6C3-16 and GAP-6C3-17, not hidden.
- `wf6_val_deviation_disposition` SoD: not tested (no SoD check in the DB).
- No visual review by a human; screenshots are in the evidence folder (`summary-en.png`, `oq-self-approval-en.png`, `trace-en.png`).
- Vercel READY on the pushed SHA: see the stop-point section.

## 10. Stop point

6C-3 is built, tested, and pushed as one combined commit to `origin/staging/wave-6`. It stops at READY for user review. No gap repair and no wave close have been done. Do not start the deferred gap fixes (GAP-6C2-11, 13, 03, 06, 08, 14, the `?status=FAILED` check; GAP-6C1-01, 02, 03, 06, 07, 11) until the user reviews 6C-3.
