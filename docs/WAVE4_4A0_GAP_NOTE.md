# Wave 4 · Station 4A-0 · schema and rule gap note (read-only)

Date: 2026-12-31. Scope: live database checks and repository reads only. **No database write, no migration, no UI change.** All queries were `SELECT` statements sent through the Supabase management API (`dbq.py`).

Companion: `docs/WAVE4_PLAN.md`.

## 1. What exists (live)

| Table | Rows (live) | RLS | Direct grants to `authenticated` | Notes |
|---|---|---|---|---|
| `result_reviews` | 0 (exact count) | on | none | Columns: `result_id`, `reviewer_id`, `decision`, `comments`, `signed_at`. |
| `electronic_signatures` | 0 | on | none | Columns: `signer_id`, `meaning`, `record_type`, `record_id`, `signed_at`, `auth_event_id`. **No `record_hash`.** |
| `certificates` | 0 | on | **SELECT** (baseline policy `certificates_read_view`, migrations 0009, 0020) | Columns: `certificate_no` (unique), `sample_id`, `status`, `current_version` (**text**). **No verification token.** |
| `certificate_versions` | 0 | on | none | Columns: `certificate_id`, `version_no`, `file_id` (→ `documents`), `content_hash`, `issued` (**text**), `revoked_at`, `version`. |
| `oos_cases` | 0 (exact count) | on | none | `ck_oos_cases_phase`: Phase_I, Phase_II, Closed. |
| `deviations`, `capa_actions`, `qc_runs` | 0 each (exact count) | on | none | `quality_events` and `investigation_actions` not counted exactly. Built in 3C-2 / 3C-3. |
| `test_results` | 8 | on | none | **No status column.** Columns include `version`, `entered_by` (text), `value_numeric`, `result_display_value`. |
| `samples` | 111 (exact count) | on | SELECT (baseline) | `samples_status_chk` already lists: `Under_Technical_Review`, `Under_QA_Review`, `Approved`, `CoA_Issued`, `OOS_Hold`, `Archived`, and the rest. |

Permissions (`permissions` table): `admin`, `approve_sign`, `assign`, `create`, `edit`, `execute`, `export`, `review`, `view`.
`approve_sign` is held by AUTH_APPROVER, LAB_DIRECTOR, QA_OFFICER and TECH_REVIEWER. `review` is held by the same four roles. This is consistent with DEC-58 (derived roles hold no `approve_sign`).

## 2. What is missing or inconsistent

### 2.1 Functions (0 found)

Repository and live check (`pg_proc`, `public` schema, name or source matching review, sign, approv, cert, coa, issue, release, retest, amend, reopen, revok, verify, qr):

- Existing and related: `wf_approve_retest` (run retest, 0028), `wf_approve_spec_version`, `wf_approve_stability_protocol`, `wf_list_coa` (lists reference-standard CoA documents, 3C-4), `wf_record_coa` (reference-standard CoA document, 3C-4).
- **Name collision risk:** `wf_record_coa` and `wf_list_coa` are for standard CoA documents, not for CoA certificates. New CoA-certificate functions must use distinct names (for example `wf_issue_coa_certificate`).
- **Missing:** any function that writes `result_reviews`, `electronic_signatures`, `certificates` or `certificate_versions`. None of the existing functions touches these tables (`pg_proc.prosrc` check: 0 matches).
- **Missing:** any function that sets sample status to `Under_Technical_Review`, `Under_QA_Review` or `CoA_Issued`. The only functions that set `Approved` are spec, protocol and stability functions, not sample approval.
- **Missing:** any M14 report read function (the only report read is `wf_stability_report`, 0038).

### 2.2 Columns and constraints

| # | Finding | Impact | Required decision or fix |
|---|---|---|---|
| G1 | `electronic_signatures` has no `record_hash` | AT-09 step 4 and DEC-13 cannot be proven | Add `record_hash` (4A). Decide hash input (section 6.3 in the plan). |
| G2 | `electronic_signatures` has no re-authentication evidence beyond `auth_event_id` | DEC-16 MFA and re-auth (AT-09 step 3) not enforceable in DB | Decide enforcement (plan §6.3). |
| G3 | `certificates` has no verification token | AT-12 QR check impossible | Add token hash column; token shape per plan §6.2. |
| G4 | `certificate_versions.issued` and `certificates.current_version` are `text` | Ordering and date checks weak; mixed types with `version_no` (integer) | Change type in 0040 (table is empty) or document as-is. Owner to confirm. |
| G5 | `result_reviews.decision` has **no CHECK constraint** | Free text decisions possible | Add CHECK (`APPROVED_TECH`, `RETURNED`, `APPROVED_QA`, and the chosen QA values). |
| G6 | `result_reviews` has no review type column (technical vs QA) and no link to the signature | Cannot tell a technical review from a QA decision; no link to `electronic_signatures` | Add `review_type` and `signature_id` (4A). |
| G7 | `test_results` has no review state | Review state must be derived or stored | Plan §6.4 decision. Recommendation: derive from `result_reviews`. |
| G8 | `certificates` direct `SELECT` for `authenticated` | DEC-67 targets new tables, so this is baseline; still a read path that bypasses `wf_*` | Plan §6.6 decision. |
| G9 | No unique rule on `result_reviews` per (result, review_type) | Duplicate reviews possible | Add unique constraint after G6. |
| G10 | No revocation fields beyond `certificate_versions.revoked_at` | Reason (≥ 15 characters, AT/PG-COA-REVOKE), actor and linked CAPA or deviation not stored | Add `revoke_reason`, `revoked_by`, link to `deviations` or `capa_actions` (4A). |

### 2.3 Privileges (DEC-67)

- New wave-4 tables, if any, get **zero** direct grants to `authenticated`, `anon` and `PUBLIC`. Verified baseline for the four core tables: none to `anon` or `PUBLIC`; `authenticated` has none on `result_reviews`, `electronic_signatures`, `certificate_versions`.
- `certificates` keeps `SELECT` for `authenticated` (G8).
- `service_role` and `postgres` have full rights (system roles, not app users).

### 2.4 Workflow states

- `samples.status` already allows `Under_Technical_Review`, `Under_QA_Review`, `Approved`, `CoA_Issued`, `OOS_Hold`. No function moves a sample into these states, so the M11/M12 state machine is not built.
- `oos_cases` has 0 rows. The auto-open path (0027) has never been exercised on live data. This is the reason AT-07 stays PARTIAL.

### 2.5 AT-10 dependency

AT-10 lists `PG-ADM-AUDIT` (M15, SUPER_ADMIN and AUDITOR) and `PG-RPT-AUDIT` (M15). Both are Wave 5. The Wave 4 part of AT-10 is the result lock and the amendment path. Full AT-10 needs the M15 pages.

## 3. Rules check (no violation found in the live state)

- **DEC-09** (no physical delete): no delete function exists in the M11/M12 area. Wave 4 must keep it that way.
- **DEC-14** (audit append-only): `audit_events` remains protected (AT-10 negative test to be run in 4A).
- **DEC-58** (no `approve_sign` for derived roles): holds in the live `role_permissions` (checked above).
- **BR-11** (SUPER_ADMIN never approves): no SUPER_ADMIN approval permission found (not in the `approve_sign` list).
- **DEC-36**: derived-role permission rows are still pending lab confirmation. Not changed.

## 4. Things that could break Wave 1–3 if changed (watch list)

- Changing `certificates` grants (G8) can break any page that reads it directly. Check the Wave 1–3 page list before changing the grant.
- Adding a CHECK on `result_reviews.decision` (G5) is safe now (0 rows).
- Changing `certificate_versions.issued` type (G4) is safe now (0 rows).
- `samples_status_chk` already allows the new statuses. Do not drop or re-create it without re-running the state tests (`station3c5`, `oq_db_checks`).

## 5. Counts used in this note

- Pages in scope: 18 (M11 4, M12 4, M14 10).
- Tables read: 5 core (`result_reviews`, `electronic_signatures`, `certificates`, `certificate_versions`, `oos_cases`) plus `test_results` and `samples`.
- Live rows (exact counts): 0 in the four M11/M12 tables; `test_results` 8; `samples` 111; `oos_cases` 0; `deviations` 0; `capa_actions` 0; `qc_runs` 0; samples in `OOS_Hold` 0.

## 6. Open decisions

Listed in `docs/WAVE4_PLAN.md` §6 (nine items). This note adds these to the plan:

- G4 type change on empty tables: owner confirmation.
- G9 and G10: confirm the revocation fields and the unique rule.

## 7. Stop

4A-0 is closed when the owner has read this note and `WAVE4_PLAN.md`. No migration has been written. The next station (4A) starts only after the owner's answers.
