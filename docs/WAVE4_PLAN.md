# Wave 4 plan · M11 Review, Approval, Signature · M12 CoA · M14 Reports

**Status: 4A closed (DEC-85). 4B closed (DEC-86): 19 endpoints under `/api/v1/wf4/`, migration `0042`, PDF, public verify, ten reports. HTTP 72/72. Reports: `docs/WAVE4_4A_REPORT.md`, `docs/WAVE4_4B_REPORT.md`. Next: 4C-1 (M11 screens), not started.** Migrations `0040`–`0042` applied.

Branch: `staging/wave-4`, created from `fff0a37` (the Wave 3 close state). `origin/main` stays at `1726bc6`. The owner merges `staging/wave-3` to `main` by PR. The agent does not push to or merge into `main`.

Basis: DEC-64 (wave split: W4 = 18 pages, AT-09..12), DEC-74 (AT-07 closes in Wave 4), `docs/PAGE_SPEC_MASTER_APPROVED_173.csv`, `docs/validation/OQ_ACCEPTANCE_TEST_PLAN_AT01_34.md`, `docs/WAVE4_4A0_GAP_NOTE.md` (live read-only checks).

## 1. Scope: 18 approved pages

Counted from the approved CSV and checked against DEC-64: **M11 4 + M12 4 + M14 10 = 18**.

| Module | Page ID | Page | Route | Approved roles (summary) |
|---|---|---|---|---|
| M11 | PG-REV-INBOX | Review Inbox | `/rev/inbox` | TECH_REVIEWER, QA_OFFICER, AUTH_APPROVER, LAB_DIRECTOR (view for AUDITOR). SUPER_ADMIN blocked (BR-11). |
| M11 | PG-REV-TECH | Technical Review | `/rev/tech` | TECH_REVIEWER acts; QA, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR view. |
| M11 | PG-REV-APPROVAL | Approval Queue | `/rev/approval` | AUTH_APPROVER and QA_OFFICER by delegation; LAB_DIRECTOR and TECH_REVIEWER only with a valid independent delegation (T-RBAC-03, T-RBAC-07). SUPER_ADMIN and ANALYST blocked. |
| M11 | PG-REV-SIGN | Signature Capture | `/rev/sign` | AUTH_APPROVER and delegated approvers. SUPER_ADMIN, ANALYST, AI_SERVICE blocked. |
| M12 | PG-COA-BUILDER | CoA Builder / Preview | `/coa/builder` | AUTH_APPROVER issues (within delegation); QA, LAB_DIRECTOR preview; AUDITOR view. ANALYST and SUPER_ADMIN blocked from issuing. |
| M12 | PG-COA-VERSIONS | CoA Versions | `/coa/versions` | AUTH_APPROVER, QA, LAB_DIRECTOR, DEPT_MANAGER, AUDITOR, RECEPTION (view/download per export rule). |
| M12 | PG-COA-VERIFY | QR Verification | `/coa/verify` | **Public** (no login; QR or certificate number) plus all internal roles. Public output limited to status and non-confidential fields. |
| M12 | PG-COA-REVOKE | Revocation History | `/coa/revoke` | AUTH_APPROVER executes revocation (within delegation); QA requests/reviews; LAB_DIRECTOR and AUDITOR view. SUPER_ADMIN and ANALYST blocked. |
| M14 | PG-RPT-INTAKE | Report: Sample Intake | `/rpt/intake` | RECEPTION, DEPT_MANAGER, QA, LAB_DIRECTOR, AUDITOR. ANALYST blocked (BR-15). |
| M14 | PG-RPT-STATUS | Report: Sample Status | `/rpt/status` | RECEPTION, DEPT_MANAGER, TECH_REVIEWER, QA, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-TAT | Report: TAT | `/rpt/tat` | DEPT_MANAGER (own dept), QA, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-OOS | Report: OOS/OOT | `/rpt/oos` | QA, LAB_DIRECTOR, AUTH_APPROVER, AUDITOR; DEPT_MANAGER (own dept). |
| M14 | PG-RPT-QC | Report: QC | `/rpt/qc` | QA, TECH_REVIEWER, DEPT_MANAGER, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-PRODUCTIVITY | Report: Analyst Productivity | `/rpt/productivity` | DEPT_MANAGER (own analysts), LAB_DIRECTOR, QA, AUDITOR. ANALYST blocked. |
| M14 | PG-RPT-INSTR | Report: Instrument Utilization | `/rpt/instr` | INSTRUMENT_OFFICER, DEPT_MANAGER (own dept), QA, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-REAGENT | Report: Reagent Consumption | `/rpt/reagent` | INVENTORY_OFFICER, DEPT_MANAGER (own dept), QA, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-STABILITY | Report: Stability | `/rpt/stability` | QA, DEPT_MANAGER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR. |
| M14 | PG-RPT-COA | Report: CoA | `/rpt/coa` | AUTH_APPROVER, QA, RECEPTION, DEPT_MANAGER, LAB_DIRECTOR, AUDITOR. ANALYST blocked when blinding is on (BR-15). |

After Wave 4: **119 of 173** approved pages (W1 24 + W2 34 + W3 43 + W4 18). Remaining: W5 21 (M15, M22, M23, M24), W6 33 (M17–M21). Total 173, checked.

## 2. Acceptance tests targeted in Wave 4

| AT | Area | Wave-4 target | Notes |
|---|---|---|---|
| AT-09 | Review, approval, e-signature (M11) | Self-review and self-approval refused; signature requires re-authentication and a meaning; `electronic_signatures` row with identity, meaning, UTC time, record hash (DEC-13); sample moves to `Approved`. | Gap: no `record_hash` column and no review-state model (4A-0 §3). |
| AT-10 | Results locked after approval; audit trail (M10/M15) | No silent edit of an approved result; an amendment creates `version_no = 2`; `audit_events` append-only. | Uses **PG-ADM-AUDIT and PG-RPT-AUDIT (M15, Wave 5)**. The Wave 4 part is the result lock and amendment path. Full AT-10 needs the M15 pages. |
| AT-11 | CoA issuance (M12) | CoA refused for a sample with an incomplete test, an unapproved result, or an open OOS (BR-06, BR-08). Issue succeeds only for an approved sample; immutable version with SHA-256 `content_hash`; sample → `CoA_Issued`. | Gap: no CoA issue function, no `CoA_Issued` transition. |
| AT-12 | QR verification (M12) | Public check shows Valid / Revoked / Not Found, certificate number, issue date and short hash only. No confidential data in the page or JSON. | Gap: no verification token column; no public read path. |
| AT-07 | OOS, full close | Approval blocked on `PG-REV-APPROVAL` and CoA blocked on `PG-COA-BUILDER` while an OOS is open or a failed result is not closed by a QA decision. Original result 88.50 kept. Wave 3 built the auto-open part (DEC-74 (3)). | Browser proof of the whole cycle, including the 4C steps, is required to move AT-07 from PARTIAL. |

Other ATs are not targeted in Wave 4 by DEC-64. Their rows in `AT_COVERAGE_MAP_WAVE3.csv` are unchanged.

## 3. Build stations (same pattern as Wave 3)

| Station | Content | Stop point |
|---|---|---|
| **4A-0** | This plan, the gap note, live read-only checks. No DB write. | Owner approves plan and decisions. |
| **4A** | Database layer: migration `0040+` (additive). Review write RPCs (`wf_record_result_review`), approval and sample status transitions, `wf_sign_record` (e-signature), CoA `wf_issue_coa`, `wf_revoke_coa`, `wf_verify_coa` (public read), report read RPCs for M14, and SQL checks. Dry run and live apply logged. Zero direct grants to `authenticated` on new tables (DEC-67). | Station report and DB suite exit 0. |
| **4B** | API layer under `/api/v1/wf4/` (GET and POST route handlers over the `wf_*` RPCs). Negative tests with exact error codes. | HTTP tests exit 0. |
| **4C-1** | UI: M11 pages (4 pages) and the sign/re-auth flow. | Browser role matrix for M11. |
| **4C-2** | UI: M12 pages (4 pages), including the public verify page (no login). | Browser role matrix for M12; public page checked for leaks. |
| **4C-3** | UI: M14 report pages (10 pages). Read-only first; export in the agreed format (section 6). | Browser role matrix for M14. |
| **Close** | Unified close: page-by-role matrix, HTTP tests, AT coverage, privilege proof, gates, Vercel READY. Status `PENDING_WAVE`, `QA_SignOff` empty (DEC-49). Stop before wave-5 work. | Owner review. |

## 4. Rules that apply to every station

- **DEC-67:** zero direct grants to `authenticated` on new wave-4 tables. All reads and writes go through `wf_*` RPCs with role checks.
- **DEC-09:** no physical delete. Cancel, void or archive with a reason.
- **DEC-14:** no UPDATE or DELETE on `audit_events` or `custody_events`.
- **DEC-58, DEC-32, T-RBAC-03/07:** derived roles hold no `approve_sign`. Approval rights are delegation-scoped.
- **DEC-13:** an e-signature records identity, meaning, UTC time and a record hash. No legal-equivalence claim.
- **DEC-16:** MFA is required for AUTH_APPROVER and QA_OFFICER. Enforcement point to be decided (section 6).
- **BR-11:** SUPER_ADMIN never approves or signs in the laboratory workflow.
- **DEC-36:** derived-role permissions and the lab-facing wording stay PROPOSED until the lab confirms them. Wave 4 does not widen any role beyond the approved CSV.
- **Migrations:** 0040 onward are new. Each is listed in the station report. Any unplanned migration is flagged (DEC-80).
- **Test data:** SIMULATED tags only. No real patient or company data (DEC-07). No physical delete of test rows (DEC-09).
- **Protected evidence:** `oq-latest`, `1C`, `2026-12-28` and wave-2/3 archives are not written.

## 5. Gaps already known before 4A

See `docs/WAVE4_4A0_GAP_NOTE.md` for the evidence. Short list:

1. No review, approval, signature, CoA issue, revoke or verify function exists (0 functions over those names).
2. No sample status transition to `Under_Technical_Review`, `Under_QA_Review` or `CoA_Issued` exists in any function.
3. `electronic_signatures` has no `record_hash` column (DEC-13).
4. `certificates` has no verification token column (AT-12).
5. `certificate_versions.issued` is `text`, and `certificates.current_version` is `text` (not a timestamp or integer).
6. `result_reviews.decision` has no CHECK constraint.
7. `certificates` keeps a baseline `SELECT` for `authenticated` (policy `certificates_read_view`, 0009). DEC-67 targets new tables, so this is an owner decision (section 6).
8. No report read RPCs for M14 exist.
9. AT-10 needs M15 pages (Wave 5).

## 6. Decisions the owner must make before 4A

1. **CoA output format.** (a) Server-side PDF with a SHA-256 seal and a QR code (needs a PDF dependency and storage). (b) Printable HTML plus structured data with a number and a hash, PDF later. Recommendation: (a), because AT-11 requires a PDF file.
2. **Verification token for the QR code.** Random opaque token per certificate version, stored as a hash, with the public page showing status only. Confirm.
3. **E-signature re-authentication and meaning list.** Re-enter password (and TOTP where enrolled). Meanings: Technical Review, Quality Approval, Final Approval, CoA Issue, CoA Revoke. Confirm the list and whether MFA is checked in the RPC (`aal2`) or only in the UI.
4. **Review state model.** Derive from `result_reviews` (recommended, no new status column on `test_results`) or add a `review_status` column. Confirm.
5. **QA review decision (PG-QLT-QA-REVIEW, deferred in 3C-2).** Recommendation: merge its write path into M11 as a QA_OFFICER `result_reviews` decision used by PG-REV-APPROVAL. The M06 page stays the entry point. Confirm.
6. **`certificates` direct SELECT for `authenticated`.** Revoke it in 0040 and read through `wf_list_coa` or a new read RPC (recommended), or keep it because RLS restricts the rows. Confirm. Check first that no Wave 1–3 page reads `certificates` directly.
7. **Report export formats for M14.** The approved CSV names PDF, CSV and XLSX. Confirm whether Wave 4 ships all three, or CSV first with PDF and XLSX deferred (as in GAP-3C5-REPORT-EXPORT).
8. **AT-10 scope.** Accept a Wave 4 partial close of AT-10 (result lock and amendment), with the M15 audit pages in Wave 5. Or hold AT-10 until Wave 5. Confirm.
9. **Lab confirmation items.** DEC-36 still applies to the derived-role permissions. The CoA wording and the report STD-21 header are PROPOSED until the lab confirms them. Confirm that Wave 4 builds with these labelled PROVISIONAL.

## 7. Stop point

Stop here. Do not write migration `0040`, do not change the database, and do not build UI until the owner approves this plan and section 6.
