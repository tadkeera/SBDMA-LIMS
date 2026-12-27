# Reference Architecture Decisions (Phase 3 — PROPOSED)

Project: SBDMA-LIMS · Date: 2026-12-27
Status: **Proposed. Not approved. Approved architecture is unchanged.**

These records summarize what Phase 3 research implies for SBDMA. None of them changes the approved architecture. Each needs owner approval before it becomes a decision.

## ADR-R01 — Use reference LIMS as feature and risk input only
- Context: five commercial LIMS and one open-source LIMS were reviewed (see benchmark report and SENAITE analysis).
- Proposal: use them only to identify features, risks, and questions. Do not copy design, UI, or code.
- Status: proposed.

## ADR-R02 — SENAITE is GPL-2.0: concepts only
- Context: SENAITE core and LIMS are GPL-2.0. SBDMA is a proprietary-style build on Supabase/Vercel.
- Proposal: no code, templates, or schemas copied. Any reuse requires a separate written owner and legal decision.
- Status: proposed (rule already applied in the Phase 3 work).

## ADR-R03 — Keep the approved storage model (no ZODB-style storage)
- Context: SENAITE uses an object database with catalogs. Approved SBDMA stack uses Supabase/PostgreSQL.
- Proposal: keep Supabase/PostgreSQL. Model rules as tables, constraints, and server-side checks.
- Status: proposed; consistent with the approved architecture.

## ADR-R04 — Instrument status is a checked precondition for results
- Context: reference systems separate instrument validity, QC validity, calibration expiry, and validation in progress.
- Proposal: result entry checks instrument status in the database layer where possible (not only in the UI). Status values come from the MBS V1.1 spec.
- Status: proposed; the exact states and blocking rules are to be specified in Phase 4.

## ADR-R05 — Append-only audit model, separate from operational records
- Context: Part 11-class audit is claimed by all five vendors. SENAITE keeps audit in a separate catalog.
- Proposal: audit table written by database triggers or server functions, not by client code; no update or delete path for audit rows; store old and new values.
- Status: proposed; to be tested in Phase 6+ (not yet implemented).

## ADR-R06 — Verification rules as explicit data
- Context: self-verification, multi-verification, and dependency verification are configurable in reference systems.
- Proposal: store the verification rule for each analysis as configuration with a version, traced to requirements; enforce it in the database.
- Status: proposed; depends on MBS V1.1 rule set (DEC-02 open).

## ADR-R07 — Vendor claims are not evidence
- Context: the benchmark rests on marketing pages only.
- Proposal: any vendor-based claim used in a requirement must be marked as "claimed" until verified by a test or documentation review.
- Status: proposed.

## ADR-R08 — No availability, backup, or RPO/RTO claims yet
- Context: vendors describe backup and disaster recovery. SBDMA runs on Vercel Hobby and a Supabase project whose plan is unverified (DEC-19).
- Proposal: no such claim is made until the plan limits are verified and recorded.
- Status: proposed; blocked by DEC-19.

## Items NOT decided here
- Whether reflex/auto follow-up rules are in scope (new scope question).
- Multi-site scope (see MBS V1.1 and the RTM).
- Sample state list for SBDMA (to be derived from MBS V1.1 in Phase 4).
