# Reference LIMS Benchmark Report (Phase 3)

Project: SBDMA-LIMS · Repo: `tadkeera/SBDMA-LIMS` · Date: 2026-12-27
Status: **Research output. Not approved. No code derived from any product.**

## 1. Scope and method

- Reference systems (from the Arabic market analysis file in the project uploads): LabWare LIMS, Thermo Scientific SampleManager, LabVantage LIMS, STARLIMS, Sapio LIMS.
- Method: review of each vendor's public product page, fetched on 2026-12-27. These are **marketing claims, not verified capabilities**. No trials, demos, or documentation packs were obtained.
- Agilent OpenLab was fetched by mistake. It is a chromatography data and informatics suite, not one of the five reference LIMS, so it is excluded.
- Vendor claims are used only to define the feature set and the questions to ask. They are not evidence that a feature works.

## 2. What the vendor pages state (publicly claimed)

| System | Public claims (as shown on the page) | Deployment | Source checked |
|---|---|---|---|
| LabWare LIMS | "Over 30,000 labs"; features: lot, stability, environmental monitoring, instrument interfacing, sample login, result entry, batch manager, inventory, external portal, training and analyst certification, barcodes, analytics; ELN, mobile, and integration add-ons; electronic records, signatures, and audit trails | LabWare SaaS, LabWare Hosted, customer cloud, self-hosted | labware.com/lims (fetched 2026-12-27) |
| Thermo SampleManager | LIMS plus built-in SDMS, ELN, and LES; step-by-step method guidance; training management and role-based access; contract-lab portal; MES/ERP integration; claims GMP, ISO 17025, and 21 CFR Part 11 support; backup and disaster-recovery options on Thermo-managed infrastructure | Cloud or on-premises | thermofisher.com SampleManager page (fetched 2026-12-27) |
| LabVantage LIMS | Single platform for LIMS, ELN, LES, SDMS, and analytics; "browser-based, HTML5" access; industry pre-configured templates; SaaS or on-premises licensing; mobile/IoT capture; claims 18 manufacturing plants and 700+ samples logged daily for one customer | SaaS or on-premises | labvantage.com home page (fetched 2026-12-27) |
| STARLIMS | LIMS and lab informatics; SDMS, LES, ELN, and analytics integration; public health and clinical platform variants; claims 2,000+ laboratories and 85+ countries | Not stated on the page reviewed | starlims.com home page (fetched 2026-12-27) |
| Sapio LIMS | Configurable without code; instrument data brought in directly; configuration reused across sites; stability, batches, and reports; sample chain of custody from accessioning to report (clinical); 21 CFR Part 11 audit trails; AI assistant (Elain) with the same permissions and audit trail as users | Not stated on the page reviewed | sapiosciences.com home page (fetched 2026-12-27) |

Thermo Scientific SampleManager page: fetched. The alternate Thermo URL in an earlier attempt failed and was not used.

## 3. Feature comparison (publicly claimed, unverified)

Legend: **C** = claimed on the vendor page reviewed; **–** = not mentioned on the page reviewed (not the same as "absent"); **Verify** = must be tested in a vendor demo or documentation review.

| Capability (SBDMA relevance) | LabWare | SampleManager | LabVantage | STARLIMS | Sapio |
|---|---|---|---|---|---|
| Sample login / management | C | C | C | C | C |
| Lot management | C | – | – | – | – |
| Stability management | C | – | C (stated in analysis) | C (stated in analysis) | C |
| Batch / run management | C | – | – | – | C |
| Instrument interfacing / data capture | C | C | C | C | C |
| Calibration, validity, QC of instruments | Verify | Verify | Verify | Verify | Verify |
| Electronic records, signatures, audit trail (21 CFR Part 11 class) | C | C | C | C | C |
| Certificate of analysis / report automation | C | – | – | – | C (reports) |
| Electronic lab notebook | C (add-on) | C (built-in) | C (in suite) | C (Labstep) | C |
| SDMS / raw data archive | – | C | C (in suite) | C | – |
| Stepwise method execution (LES) | – | C | C (in suite) | C | – |
| Training and analyst qualification | C | C | – | – | – |
| External customer portal | C | C (contract lab) | – | – | – |
| Environmental monitoring | C | – | C | – | – |
| Barcode / label printing | C | C | – | – | – |
| Mobile access | C (app) | C (tablet) | C (browser, mobile/IoT) | – | – |
| Configuration without code | C | C | C (industry templates) | – | C |
| Multi-site / multi-plant | – | – | C | – | C |
| Deployment choice (cloud / on-prem) | C | C | C | – | – |
| Analytics / dashboards | C | C | C | C | C |

Conclusion from the table: the public claims confirm the broad feature set in the SBDMA scope (samples, batches, stability, instruments, audit, reports, training, external portal). They do not show how each vendor implements the rules that matter most to SBDMA (see section 4). Those must be tested, not assumed.

## 4. Lessons for SBDMA (design questions, not decisions)

1. **Configuration over code.** Several vendors sell "no-code" configuration. SBDMA should decide early which rules live in data (configuration tables) and which in code. Owner decision needed when workflows are specified in Phase 4.
2. **Instrument validity as a first-class state.** The SENAITE model separates instrument validity, QC validity, out-of-date status, and validation in progress (see `SENAITE_REFERENCE_ANALYSIS.md`). Result entry should be blocked or flagged when an instrument is not valid. This is a requirement candidate, not a copied design.
3. **Verification rules.** Reference systems enforce self-verification limits, multi-person verification, and dependency checks on analysis results. SBDMA requirements must state the rule set explicitly (MBS V1.1 is the governing spec, pending DEC-02).
4. **Audit trail separated from operational data.** Use an audit model that cannot be edited through normal application paths. Store audit events separately from working records. (SENAITE uses a separate audit catalog; the principle is generic.)
5. **Electronic signatures.** All five vendors claim Part 11 support. SBDMA must define signature meaning, re-authentication, and record linkage in its own specification.
6. **Offline use.** None of the five vendor pages describes offline result entry. This supports DEC-12 (minimal offline scope). Do not promise offline results or approval.
7. **Deployment and availability.** Vendors claim backup and disaster recovery on managed infrastructure. SBDMA cannot make such claims until DEC-19 (Vercel Hobby and Supabase plan adequacy) is verified. No RPO/RTO or uptime claims are made in this report.
8. **Multi-site.** Only LabVantage and Sapio explicitly claim multi-site or multi-plant operation. SBDMA's multi-site scope must be checked against the approved specification before design.

## 5. What this report does NOT establish

- It does not verify any vendor claim. Every row marked C is a claim from a marketing page.
- It does not evaluate price, licensing, vendor support, or regulatory audit history.
- It does not cover the Thermo SampleManager documentation beyond its main product page.
- It does not include a UI/UX review. The Phase 3 plan listed `REFERENCE_UI_UX_GUIDELINES.md`; it was **not written** in this phase and is carried to Phase 4 (requirements of interface and workflow).

## 6. Open items

- Owner review of section 4 questions (to be resolved during Phase 4 workflow specification).
- Vendor documentation review if the owner wants deeper evidence (optional, not on the critical path).
- DEC-19 verification (Vercel, Supabase plan limits) before any availability claim.
