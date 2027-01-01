# Wave 6 · Station 6A-0 · Gap note

Status: read-only planning, manifest reconciliation, and schema inventory. No app code, no migration, no `SIMULATED` rows. Branch `staging/wave-6`.

Sources of this note: the live project `fuibcbzujdhrbwrnkzxu` (SBDMA-LIMS) was queried with `SELECT` only. No DDL or DML was run. Migration history: 12 applied, latest version `20261230200000`.

## 1. Merge record (DEC-100)

- `staging/wave-5` merged into `main` by fast-forward: `bde3718..a80ce52`. No force push.
- **PR #4** (`staging/wave-6` → `main`) was merged by the owner on GitHub. The merge commit is `51d5a5b` ("Merge pull request #4 from tadkeera/staging/wave-6"). Its tree is identical to `41ab050`, so `main` now contains the 6A-0 docs, evidence and manifest retag. No app code changed.
- Production deploy of `51d5a5b` on `main`: CANCELED by the Ignored Build Step (intended, DEC-93).
- `a80ce52` on `staging/wave-5`: preview READY (`dpl_8pKFbxU5dgQRsMomSLqCYN9Fmq3b`).

## 2. Manifest reconciliation (owner option 2, DEC-100)

Scope: the 94 screens that are registered in `web/lib/w1/pages.ts` but were SPECIFIED in the manifest.

Rule: a screen is retagged only if (a) its manifest route equals its `pages.ts` route, and (b) `web/app/[locale]/<route>/page.tsx` exists and has a default export.

Result: **94 of 94 passed. 94 retagged.**

Evidence: `tests/evidence/w6-6a0/manifest_w1_w3_audit.json`.

Diff: `web/lib/page-manifest.json` changed by exactly 94 `status` lines. No other fields changed.

Distribution:

| | Before (`main` at `bde3718`) | After (this branch) |
|---|---|---|
| IMPLEMENTED | 46 | 140 |
| SPECIFIED | 127 | 33 |
| Total | 173 | 173 |

The retag records that the route file exists. It is not a browser test. Behaviour evidence stays with the Wave 1–3 station reports.

Build gates on `41ab050`: `tsc --noEmit` exit 0; `next build` exit 0; logs in `tests/evidence/w6-6a0/`.

## 3. Existing database coverage for M17–M21 (live, read-only)

All 121 public tables have RLS enabled. None has `FORCE ROW LEVEL SECURITY`.

### 3.1 Tables that already exist and match Wave 6 screens

| Module | Existing table (live) | Notes |
|---|---|---|
| M17 | `regulatory_sources` (12 cols), `regulatory_editions` (14), `regulatory_references` (14), `regulatory_spec_links` (13), `regulatory_change_reviews` (12) | Covers sources, editions, references and licence fields (`access_status`, `license_reference`, `verification_status`). |
| M18 | `ai_sessions` (10), `ai_messages` (11), `ai_chunks` (12), `ai_sources` (11), `ai_retrieval_citations` (11), `ai_feedback_evaluations` (12), `ai_model_registry` (12), `ai_policy_events` (10) | `ai_policy_events` has `action_type`, `blocked_reason`, `occurred_at`. |
| M19 | `resource_status_snapshots` (12, has `utilization_pct`), `resource_alerts` (13) | Covers PG-RES-USAGE. |
| M20 | `offline_policy_rules` (12), `sync_devices` (12), `sync_queue_items` (16), `sync_conflicts` (13), `sync_audit_events` (11) | Drafts are not in the DB (browser-side, see plan §6.2). |
| M21 | `validation_projects` (11), `validation_documents` (14), `validation_requirements` (10), `validation_tests` (13), `validation_evidence` (11), `validation_risk_assessments` (19), `validation_trace_links` (10), `validation_deviations` (12), `change_controls` (14) | Covers URS, FS, DS, protocols, IQ/OQ/PQ, risk, trace, evidence, change control. |

### 3.2 Candidates for a new table

No new table is proven necessary yet. These are the only gaps I found. Each needs an owner decision (plan §6):

- M18 PDF extraction results: no table for extracted values from uploaded PDFs (`PG-AI-PDF`). Candidate: `ai_pdf_extractions`.
- M18 OOS and insight summaries: no table for generated summaries (`PG-AI-OOS`, `PG-AI-INSIGHTS`). Candidate: `ai_generated_summaries`, if summaries must be stored. If they are generated on the fly, no table is needed.
- M20 local drafts: no table by design (browser-side). Not a gap.

Functions: none of the `ai_*`, `offline*`, `sync*`, `val*`, `reg*` or `regulatory*` functions exist in `public`. The only Wave 6-adjacent functions are `wf_link_spec_regulatory`, `wf_list_regulatory_references` and `wf_list_spec_regulatory_links`, which are security definer. All Wave 6 RPCs are therefore new work for 6A and 6B.

## 4. Live text of `ck_import_blocks_regulated_records` (`GAP-5C3-IMPORT-SAMPLES-DB`)

Table: `public.import_batches`. Live definition, verbatim from `pg_get_constraintdef`:

```
CHECK (((operation_mode = 'PORTABILITY_EXPORT'::text) OR (lower(target_entity) <> ALL (ARRAY['test_results'::text, 'certificates'::text, 'electronic_signatures'::text, 'audit_events'::text, 'custody_events'::text, 'ai_policy_events'::text]))))
```

The list of blocked entities is: `test_results`, `certificates`, `electronic_signatures`, `audit_events`, `custody_events`, `ai_policy_events`. **`samples` is not in the list.** This confirms `GAP-5C3-IMPORT-SAMPLES-DB` (Medium). The fix is a new migration in 6A that replaces the constraint with `samples` added. Migrations are not edited in place.

## 5. DEC-67 check (zero direct privileges for new Wave 6 tables)

Checked live with `information_schema.role_table_grants`, for `anon`, `authenticated` and `PUBLIC`.

**Existing tables that already have direct grants to `authenticated` (SELECT only):**

| Table | Grant | Module | Status |
|---|---|---|---|
| `resource_status_snapshots` | `authenticated` SELECT | M19 | Existing Wave 4 or 5 grant. Conflicts with DEC-67 if DEC-67 applies to existing tables. **Owner decision needed** (plan §6.3). |
| `sync_devices` | `authenticated` SELECT | M20 | Existing grant. Same question. **Owner decision needed.** |

All other Wave 6-related tables listed in §3.1 have **no** direct grant to `anon`, `authenticated` or `PUBLIC`. This already meets DEC-67 for existing tables.

`service_role` holds full privileges on all of them. That is the Supabase default. The DEC-67 rule is about `anon`, `authenticated` and `PUBLIC`, and this check confirms it on the live DB.

For new Wave 6 tables (created in 6A): the rule applies as stated. Zero direct privileges for `anon`, `authenticated` and `PUBLIC`, including `SELECT`. Access goes through security definer RPCs. This is checked by a test in 6A.

## 6. `require_mfa_aal2` (verified read-only)

- Defined in migration `0040` as a row in `public.wave4_controls` (key `require_mfa_aal2`, default `'false'`).
- Live value: `false`.
- WAVE5_CLOSE_REPORT §7.1 said the key was not found in `public.system_settings`. That was the wrong table. The report wording is historical and is left unchanged. This note is the correction.

## 7. Offline setting (verified read-only)

`system_settings.setting_key = 'offline.prohibited_operations'`, category `OFFLINE`, `is_locked_baseline = true`, `gmp_impact = true`:

```
{"prohibited": ["ESIGN", "APPROVE_RESULT", "ISSUE_COA", "CLOSE_OOS", "RBAC_CHANGE", "AUDIT_EXPORT"], "wipe_on_logout": true}
```

The column is `setting_key` (not `key`). The value is locked. Changing it needs a change control.

## 8. Corrections to earlier session notes

- Wave 6 screen count by module: M17 4, **M18 7**, M19 1, M20 8, M21 13. Total 33. The earlier "M18 ×6" was wrong.
- `require_mfa_aal2` lives in `public.wave4_controls`, not `system_settings`.

## 9. Gap register for Wave 6

| Gap | Severity | Status at 6A-0 | Owner of the fix |
|---|---|---|---|
| `GAP-5C3-IMPORT-SAMPLES-DB` | Medium | Confirmed live. Fix in 6A (`0048`). | 6A |
| `GAP-5C3-LAB-DIRECTOR-M24` | Low | Open, fail-closed (DEC-36). | Lab confirmation |
| `GAP-5C3-DEPT-MANAGER-POSITIVE` | Low | Deferred test gap. | Later |
| `GAP-W5-0046-LOG` | Low | Accepted as historical (DEC-100). Do not re-run `0046`, do not back-date logs. | Closed as doc gap |
| `GAP-W5-PROD-BACKUP-RPO-RTO` | High | Open. Gates AT-14. Free plan has no PITR. | Owner, before production |
| `GAP-W4-MFA-DEMO-ENROLLMENT` | High | Open. `require_mfa_aal2 = false`. | Owner (enrol MFA, DEC-16) |
| `GAP-W4-TOKEN-ENTROPY` | High | Open. About 122 bits, not 256. | Owner, before production |
| `GAP-W4-CRED-EXPOSURE` | High | Open. Owner decides on rotation. | Owner |
| `GAP-W4-COA-STORAGE` | Medium | Open, deferred. No private bucket decided. | Owner |
| `GAP-W4-VERIFY-RATE-LIMIT` | Medium | Open. In-memory limit per instance. | Before production |
| `GAP-W5-LOGIN-FAILED-CAPTURE` | Medium | Open, pre-production. | Before production |
| `GAP-W5-USER-WRITES` | Medium | Read-only in Wave 5. | Owner decision |
| `GAP-5C1-SESSION-NOT-RECORDED` | Medium | Open, pre-production blocker (DEC-97). | Before production |
| `GAP-W4-RESULT-FIXTURE-DELETE` | Low | Open. DELETE on `test_results` not blocked. | Later |
| `GAP-5C2-DOC-UPLOAD`, `GAP-5C2-NEW-DOCUMENT`, `GAP-5C2-USER-PICKER`, `GAP-5C2-MY-ASSIGNMENTS`, `GAP-5C2-WORKFLOW-WRITE`, `GAP-5C2-DOC-LABEL-SYNC` | Deferred | Stay open. | Later |
| **New, 6A-0** · DEC-67 grant conflict on `resource_status_snapshots` and `sync_devices` | Medium | Open. Owner decides whether existing grants are revoked. | Owner (plan §6.3) |

The ten pre-production blockers in WAVE5_CLOSE_REPORT §7.1 are approved as the pre-production list (DEC-100). `GAP-5C2-SELF-REVIEW` is closed (DEC-98).

## 10. Not done in 6A-0

- No `0048` migration, no Wave 6 application code, no route files, no `pages.ts` registration.
- No DDL or DML on the live DB. All queries were `SELECT`.
- No Playwright run, no `http_5b`, no new `SIMULATED` rows.
- Credentials were not read or printed.
