# Phase 4 — Master Build Specification V1.1: Consolidation Report

Project: SBDMA-LIMS · Repo: `tadkeera/SBDMA-LIMS` · Date: 2026-12-27
Governing source: `SBDMA-LIMS_Master_Build_Specification_V1.1` (DEC-02 confirmed by owner, 2026-12-27).
Status: **Consolidation complete for the parts read; Phase 4 exit NOT yet approved** (see section 10). No code written. No test executed.

Roadmap deliverable (uploads, Phase 4): "SBDMA-LIMS Master Build Specification V1.1" — review original spec, merge approved requirements, resolve duplicates and conflicts, unify modules/pages/workflows, define business rules and permissions, define acceptance and test criteria, produce the unified build document.

---

## 1. What was done in this phase

| Step | Result | Evidence |
|---|---|---|
| Re-read the governing body (V1.1 §0–§8, lines 1–225 of the text export) | Done | Sections 0–8 read in full |
| Read Annex 15 (V1.0 catalogs: modules, pages, roles, workflows, add-ons, FR, BR, NFR, entities, integrations, KPIs, AT-01..14, standards list, build stages) | Done | Lines 735–1082 |
| Read completion package sections 6–16 (workflows WF-*, offline matrix, AT-15..34, standards template, RBAC minimum, ADRs, backlog, gates, demo assumptions) | Done | Lines 550–737 |
| Check the duplicate copies inside the source (Annex A vs Annex B) | Done | Section 4 |
| Extract the master register from the .docx by script (not by hand) with count assertions | Done | `tools/build_master_register.py` → `docs/MBS_V1.1_MASTER_REGISTER.csv` (211 rows) |
| Check source-document facts that affect free-plan decisions | Done (web sources, section 7) | Supabase and Vercel public documentation |

**Read in the completion of Phase 4 (2026-12-27):**
- Governing sections 1–20 and Annex C §0–5 (spec .txt lines 226–549); supplement and section 15 catalogs (lines 551–1084). Annex C content after §5 not verified.
- Annex D (Professional Standard, 43 standards) lines 1075–2161, read as headings and requirement lines (structured read, not every sentence).
- Annexes E and F (lines 2162–4326) are not read in detail. No Phase 4 requirement is taken from them; they are reference only.
- Page inventory reconciled to MBS 15.2 (docs/PAGE_RECONCILIATION.csv).

---

## 2. Register (machine-readable, generated from the source .docx)

| Type | Count | Expected | Result |
|---|---|---|---|
| FR (FR-001..FR-050) | 50 | 50 | PASS |
| BR (BR-01..BR-15) | 15 | 15 | PASS |
| NFR (NFR-01..NFR-18) | 18 | 18 | PASS |
| AT (AT-01..AT-34: 14 original + 20 from readiness §8) | 34 | 34 | PASS |
| Modules (01..24) | 24 | 24 | PASS |
| Roles (MBS 15.3) | 13 | 13 | PASS (earlier expectation of 12 was wrong; the source lists 13) |
| Workflows (WF-*) | 7 | 7 | PASS (WF-SAMPLE-01 is the seventh, from the sample lifecycle) |
| Standards (01..43) | 43 | 43 | PASS (see CON-001 for the "41" wording) |
| Conflict items CON-001..006 (source §5) | 6 | 6 | PASS |
| Page names (MBS 15.2) | 167 | — | Page inventory draft has 173 PG rows (adds readiness §4 items). Reconcile in Phase 5. |

Rows in duplicate copies: all FR, BR, NFR, entity, integration, KPI, AT-01..14, assumption, risk and readiness tables are **identical** in the two copies inside the source (Annex A and Annex B). The one exception is the build-stage table (section 4).

---

## 3. Source conflicts CON-001..006 (inside the V1.1 file) — how they are mapped

| CON | Conflict (source) | Resolution in source | Mapped to | Status |
|---|---|---|---|---|
| CON-001 | 41 vs 43 standards | Use numbered 01–43 | C-01 | Confirmed by owner (DEC-20) |
| CON-002 | Real roles and permissions need lab approval | Demo roles configurable and labelled; no production permissions until RBAC matrix is approved | C-02/DEC-02 | Open: RBAC approval by lab (see section 8) |
| CON-003 | No approved specs, methods or SOPs | Never invent limits or methods; synthetic labelled data | §14 Demo assumptions | Applied in design rules |
| CON-004 | Cloud Stage A vs On-Premises Stage B | Portable adapters; Stage A success does not close Stage B | ADR-001, AT-34 | Open: PoC in Phase 5/12 |
| CON-005 | Offline vs final approval | Drafts and queued notes only; approval needs server + auth | DEC-12, WF-OFF-01 | Accepted (DEC-12) |
| CON-006 | Demo does not prove compliance | Show "Not Validated / Not Qualified" | §0, C-16 | Applied in design rules |

---

## 4. Duplicate-copy conflict: build stages (NEW, C-21)

The source has two different phase tables:
- **Body §19 / Annex A §15.14**: build stages **B0–B10** (Discovery & Baseline → … → B8 Demo Hardening → B9 Post-Demo Re-Foundation → B10 On-Prem & Validation).
- **Annex B (SRS §15 release plan)**: releases **V0–V4** (V0 Discovery, V1 Core LIMS Pilot, V1.1 Quality & Resources, V1.2 CoA & Reporting, V2 Advanced, V3 On-Premises, V4 Validation).

Both describe the same scope in different groupings.

**Proposed resolution (needs owner decision DEC-21):** use the body's **B0–B10** as the build sequence, because the body is governing (DEC-02). Keep **V0–V4** as release labels for owner-facing milestones only, and map each release to build stages as in section 5. Do not implement both.

---

## 5. Module → build-stage map (PROPOSED, derived from B0–B10 text)

| Module | Name | Build stage | Notes |
|---|---|---|---|
| 01 | Executive Dashboard | B6 | Dashboards and analytics |
| 02 | Sample Management | B3 | Requests, intake, IDs, aliquots |
| 03 | Product & Pharmaceutical Registry | B3 | |
| 04 | Laboratory Departments | B3 | |
| 05 | Test Management | B3 | Catalog, methods, specs linkage |
| 06 | Specification & OOS Engine | B3 (specs) / B4 (OOS) | DEC-15 extended scope (Quality) |
| 07 | Instrument Management | B5 | Calibration, maintenance |
| 08 | Reagents & Reference Standards | B5 | |
| 09 | Stability Management | B5 | |
| 10 | ELN & LES | B4 | Analyst workspace |
| 11 | Review & Approval | B4 | Separation of duties |
| 12 | Certificate of Analysis | B6 | CoA, QR |
| 13 | Inventory & Training | B5 | Competency gates (C-06 entities missing) |
| 14 | Reports & Analytics | B6 | |
| 15 | System Administration & Audit | B2 | RBAC, settings, audit |
| 16 | Digital Chain of Custody | B3 | Owns custody events (C-11) |
| 17 | Regulatory Specifications Library | B7 | ADD-REG-001 |
| 18 | AI Laboratory Assistant | B7 | Advisory only |
| 19 | Laboratory Resource Intelligence | B7 | |
| 20 | Offline-First Operations | B7 | Minimal scope (DEC-12) |
| 21 | Validation & Compliance Management | B7 | |
| 22 | Documents & SOP Management | B2 | |
| 23 | Notifications & Workflow | B2 | |
| 24 | Multi-Site & Integration | B7 | ADR-009; one organization in Demo |

Six enterprise extensions (MBS §2.5) = modules **16–21**. Requirement IDs are kept as in source. Navigation IDs for the extensions are **ADD-EXT-01..06** (new, proposed; no source renumbering, DEC-08).

---

## 6. Acceptance criteria → build stage (PROPOSED)

| Stage | Acceptance tests | Test type (proposed) |
|---|---|---|
| B2 | AT-13 (unauthorized API access), AT-33 (server-side RBAC denial) | Security/integration |
| B3 | AT-01, AT-02, AT-03, AT-30, AT-31, AT-32 | Integration/E2E |
| B4 | AT-06, AT-07, AT-08, AT-09, AT-10 | Unit/integration |
| B5 | AT-04, AT-05 | Integration |
| B6 | AT-11, AT-12 | E2E/security |
| B7 | AT-15..AT-29 (regulatory, AI, resource intelligence, offline, validation) | Integration, security, offline tests |
| B8 | AT-14 (restore) — **see free-plan conflict C-17** | Backup/restore |
| B10 | AT-34 (portability PoC) | Migration/PoC |

Test IDs follow DEC-17: `T-<REQ-ID>-nn` for requirement tests, `AT-nn` for acceptance tests. Status is `NOT EXECUTED` until run.

---

## 7. Free-plan conflicts (NEW, owner instruction 2026-12-27: free plans only)

The owner confirmed Vercel Hobby and Supabase Free only, and no paid actions. The requirements below assume capabilities that the free plans do not provide. These conflicts must be decided, not hidden.

| CON | Requirement(s) | Free-plan fact (source) | Impact |
|---|---|---|---|
| C-17 | FR-047, NFR-12, AT-14, STD-23 (backup, RPO/RTO, restore) | Supabase Free: "Automatic backups — Not included"; "Point in time recovery — Not included" [supabase.com/pricing]. Free has no backups you can rely on; owner must export data themselves (`pg_dump` / Supabase CLI) [supabase.com/docs/guides/platform/backups]. | Platform restore cannot be claimed. A free self-export schedule and an owner-chosen storage place are needed (DEC-23). |
| C-18 | NFR-02 (99.5% availability) | Supabase Free: "Uptime SLAs — Not included"; free projects pause after 1 week of inactivity [supabase.com/pricing]. Vercel Hobby: when limits are exceeded the feature is paused until the period ends (30 days in most cases) [vercel hobby pages, via third-party summaries]. | NFR-02 cannot be claimed. Replace with "no availability commitment; Demo only" (DEC-24). |
| C-19 | Whole Demo hosting | Vercel Terms §4: Hobby is "for your personal or non-commercial use" (terms updated 2026-10-19). Vercel does not define "commercial" in the current terms. | Owner must confirm that this Demo is non-commercial. If it is part of paid work, Pro is required, which the owner has excluded (DEC-22). |
| C-20 | FR-020 raw data uploads, FR-031 CoA PDFs, storage of documents (STD-20) | Supabase Free: about 500 MB database and about 1 GB file storage; egress 5 GB/month (third-party summaries of the pricing page). Figures must be re-checked before use. | Demo file volume must be limited with synthetic data. Upload size limits to be set in Phase 5. |
| C-22 | NFR-04 MFA for sensitive roles (and DEC-16) | MFA availability on Supabase Free **not verified** in this phase. | Verify before claiming MFA. Until then, MFA is "required, not yet verified" (DEC-25). |

Note: the public Supabase and Vercel pages were searched on 2026-12-27. Plan limits can change; they must be re-checked before any Phase 13 or Phase 15 claim.

---

## 8. Business rules, permissions and separation of duties (consolidated)

**Business rules BR-01..BR-15** are unchanged from the source (register rows). Key rules for build:
- BR-01: no test starts until analyst, instrument, method and material readiness and required QC pass.
- BR-02: exceptions only through approved policy with authorized owner, reason, scope, duration and audit.
- BR-05: approved results are never silently replaced; correction is a new version with review.
- BR-06: open OOS blocks approval and CoA.
- BR-10: every sensitive action is checked on the server.
- BR-11: the system administrator does not gain the right to change or approve results.
- BR-15: blinding applies to UI, API, reports and search.

**Permissions:** the minimum RBAC matrix is in the completion package §10 (view, create, edit, assign, execute, review, approve/sign, export, admin per role). Rule: **no technical approval right is granted just because a user is a manager or system administrator**. Approval requires a separate, scoped, audited delegation.

**Roles (13, MBS 15.3):** Super Administrator, Laboratory Director, Department Manager, Sample Reception Officer, Laboratory Analyst, Technical Reviewer, QA Officer, Authorized Approver, Auditor, Instrument Officer, Inventory Officer, Training Coordinator, AI Assistant (service identity, read-only, no approval).

**Demo accounts (§24):** one per required role family: manager, reception, analyst, reviewer, QA, approver, auditor. Each labelled DEMO.

---

## 9. Phase 4 gate status (MBS §13 gates A–E)

| Gate | Condition | Status |
|---|---|---|
| A — Coverage | Every source item in RTM or N/A with reason | Largely met (Phase 2 RTM 123 rows + register). Open: standards body not fully read; completion package 226–550 not fully read. **Partial.** |
| B — Architecture | ERD, data dictionary, ADRs, portability matrix reviewed | Not started (Phase 5). |
| C — Functional detail | Page inventory, workflows, RBAC complete | Partial: workflows (6 WF + sample), RBAC minimum matrix exists; per-page spec not written; RBAC awaits lab approval. |
| D — Verification | Acceptance tests linked to every testable requirement | Mapping done (section 6); tests not written. |
| E — Build authorization | Sponsor approves V1.1 + package + backlog as baseline | **Pending owner.** |

---

## 10. Owner decisions needed to close Phase 4

| ID | Question | Recommended default |
|---|---|---|
| DEC-21 | Build sequence: use body B0–B10 and treat V0–V4 as release labels? | **Accepted (2026-12-27)** |
| DEC-22 | Is this Demo non-commercial (required for Vercel Hobby, C-19)? | **Confirmed by owner (2026-12-27): not commercial.** |
| DEC-23 | Where do self-made database exports (C-17) go, and how often? | **Accepted: weekly, synthetic data only, storage local (computer or phone).** |
| DEC-24 | Accept "no availability commitment" for the Demo instead of 99.5% (C-18)? | **Accepted (2026-12-27).** |
| DEC-25 | Verify MFA availability on Supabase Free before relying on it (C-22)? | Verify in Phase 5 |
| DEC-16 | MFA scope | **Accepted (2026-12-27)** |
| DEC-25 | MFA on Supabase Free | **Verified: TOTP included; phone MFA is paid, excluded (Demo: TOTP only).** |
| RBAC | Approval of the minimum RBAC matrix (CON-002) | **Approved by owner (2026-12-27)** as the baseline for Demo |

---

## 11. Next steps

1. Owner answers section 10 (DEC-21..25, DEC-16, RBAC).
2. Read completion package 226–550 and the standards body (1083–4326) in full; update STANDARDS_APPLICABILITY_MATRIX (STD statuses from TBD/PROPOSED to justified).
3. Reconcile page inventory (173 PG rows vs 167 source names).
4. Owner action R-05 (Vercel production branch) — still open (see log).
5. After approval: Phase 5 — architecture, ERD, data dictionary, ADRs (ADR-001..010), portability matrix.
