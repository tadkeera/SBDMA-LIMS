# SENAITE Reference Analysis (Phase 3)

Project: SBDMA-LIMS · Date: 2026-12-27
Status: **Study notes only. No code, text, or data structures were copied.**

## 1. Licensing (governs how SENAITE may be used)

- Sources reviewed: `senaite.core` (commit `23d3f28`, 2026-12-25, version 2.7.0 unreleased), `senaite.lims` (`f6675a6`), `senaite.docker` (`9f96cad`).
- License: **GNU General Public License v2.0** (both `senaite.core` and `senaite.lims`, per the README of `senaite.lims`).
- Consequence for SBDMA: copying or deriving code from SENAITE would bring GPL-2.0 obligations into the SBDMA codebase. **Rule adopted: concepts only.** SBDMA designs its own schema, rules, and UI from the approved MBS V1.1 specification. Any future use of SENAITE code requires a separate owner and legal decision and is **not** approved.
- Clones are in `/home/user/work/ref/` (outside the repo). They are not committed to the project.

## 2. Architecture (observed at a high level)

- Stack: Python 2-era Plone/Zope/Archetypes lineage. About 223 `.py` files import Zope/Plone/Acquisition modules; about 17 reference ZODB/persistent storage.
- Persistence: object database (ZODB) and catalogs, not a relational schema. **This differs from the approved SBDMA architecture** (Supabase / PostgreSQL). SENAITE's storage model is therefore not a template for SBDMA.
- Configuration is partly in code and partly in content types and vocabularies (for example, `SelfVerification` is an integer field with a vocabulary on analyses).
- Reflex rules: 31 lines in `content/reflexrule.py` define automatic follow-up actions. This is a concept: rules that trigger follow-up analyses from results.
- Read API: a JSON API with read routes (`jsonapi/read.py`).

## 3. Concepts observed (idea-level, for requirement review)

### 3.1 Sample lifecycle (states observed in the workflow definitions)
registered → sample_due → to_be_sampled → sample_received → unassigned / assigned → to_be_verified → verified → published, plus invalid, cancelled, rejected, dispatched, disposed.

Relevance: SBDMA must define its own sample states, owners, and transition guards from MBS V1.1. The list above is an example of the kind of state coverage needed (receipt, disposal, rejection, and cancellation are all states to specify).

### 3.2 Analysis verification guards (concept)
Observed guard types: self-verification rules, multi-verification rules, and dependency verification (a result cannot be verified until its dependencies are verified).

Relevance: SBDMA must state for each analysis whether self-verification is allowed, how many verifiers are required, and what dependency order applies. These are business rules; each must be traced to MBS V1.1 before implementation.

### 3.3 Partitioning (concept)
A sample cannot be partitioned from a partition (guard `guard_create_partitions`).

Relevance: a rule candidate for SBDMA sample splitting. Confirm against MBS V1.1 before adoption.

### 3.4 Instrument status model (concept)
Separate flags for: validity, QC validity, out-of-date (calibration expired), and validation in progress.

Relevance: strongly relevant to SBDMA instrument and calibration requirements. Recommend that result entry check instrument status (a rule to specify in Phase 4). Splitting "valid", "QC valid", and "in calibration" is a design choice to decide in the specification, not a copied design.

### 3.5 Audit log
A separate audit catalog records changes; the SENAITE changelog shows work on "real changes only" in the audit diff (issue #3126).

Relevance: SBDMA audit requirements (Part 11 class) should require before/after values and an unmodifiable history. Keep audit storage separate from working tables.

### 3.6 Quantification limit validation
Changelog item #3133 concerns the upper quantification limit (ULOQ) message.

Relevance: SBDMA analysis specs need explicit range limits (LOQ/ULOQ or specification limits) with defined messages. Confirm the required limits in MBS V1.1.

## 4. What SBDMA takes from this analysis

| Area | SBDMA action |
|---|---|
| Storage | **Do not follow.** SBDMA stays on the approved Supabase/PostgreSQL architecture. |
| Code | **Do not copy.** Write SBDMA code from the MBS V1.1 spec. |
| Sample states | Use as a checklist of coverage. Define SBDMA states in Phase 4. |
| Verification rules | Define explicitly per analysis. Trace each rule to a requirement. |
| Instrument status | Include validity, QC validity, and calibration status as separate requirements. |
| Audit | Separate, append-only audit model. |
| Reflex / auto follow-up rules | Candidate feature. Scope decision needed (not in DEC list yet). |

## 5. Limits of this analysis

- Code was read by structure and search, not executed. No SENAITE instance was run.
- SENAITE 2.7.0 is unreleased; behavior may change.
- Only the parts listed above were examined. The full test suite and the Docker setup were not analyzed.
- This is a reference, not a validation of any SENAITE behavior.
