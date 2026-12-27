# SBDMA-LIMS — Page Inventory (DRAFT, Phase 2)

Date: 2026-12-27. Source: MBS 15.2 catalog + Readiness §4 prefixes. This is an **index of Page IDs and routes**. Full per-page specification (roles, actions, fields, validations, loading/empty/error states, offline behaviour) is required by Readiness §4 and is due in Phase 7 (GAP-10). Status for every page: `SPECIFIED (ID only)`.

Routes use `/[locale]/...` so Arabic (RTL) and English (LTR) share one route tree.

| Page ID | Page | Module | Route (proposed) | Status |
|---|---|---|---|---|
| PG-AUTH-LOGIN | Login | CC | /[locale]/auth/login | SPECIFIED (ID only) |
| PG-AUTH-RECOVERY | Password Recovery | CC | /[locale]/auth/recovery | SPECIFIED (ID only) |
| PG-USER-PROFILE | User Profile | CC | /[locale]/user/profile | SPECIFIED (ID only) |
| PG-AUTH-SESSIONS | Session/Device Management | CC | /[locale]/auth/sessions | SPECIFIED (ID only) |
| PG-AUTH-LANG | Language Selection | CC | /[locale]/auth/lang | SPECIFIED (ID only) |
| PG-DASH-EXEC | Executive Dashboard | M01 | /[locale]/dash/exec | SPECIFIED (ID only) |
| PG-DASH-KPI | KPI Drill-down | M01 | /[locale]/dash/kpi | SPECIFIED (ID only) |
| PG-DASH-DEPT | Department Performance | M01 | /[locale]/dash/dept | SPECIFIED (ID only) |
| PG-DASH-OOS | OOS Overview | M01 | /[locale]/dash/oos | SPECIFIED (ID only) |
| PG-DASH-WORKLOAD | Workload & TAT | M01 | /[locale]/dash/workload | SPECIFIED (ID only) |
| PG-SMP-REGISTER | Sample Register | M02 | /[locale]/smp/register | SPECIFIED (ID only) |
| PG-SMP-REQ-LIST | Request List | M02 | /[locale]/smp/req-list | SPECIFIED (ID only) |
| PG-SMP-REQ-NEW | Create Request | M02 | /[locale]/smp/req-new | SPECIFIED (ID only) |
| PG-SMP-INTAKE | Sample Intake | M02 | /[locale]/smp/intake | SPECIFIED (ID only) |
| PG-SMP-ACCESSION | Accessioning | M02 | /[locale]/smp/accession | SPECIFIED (ID only) |
| PG-SMP-DETAIL | Sample Details | M02 | /[locale]/smp/detail | SPECIFIED (ID only) |
| PG-SMP-TIMELINE | Sample Timeline | M02 | /[locale]/smp/timeline | SPECIFIED (ID only) |
| PG-SMP-MOVEMENT | Sample Movement | M02 | /[locale]/smp/movement | SPECIFIED (ID only) |
| PG-SMP-COC | Chain of Custody | M16 | /[locale]/smp/coc | SPECIFIED (ID only) |
| PG-SMP-LOCATIONS | Storage Locations | M02 | /[locale]/smp/locations | SPECIFIED (ID only) |
| PG-SMP-REJECT | Rejection / Hold | M02 | /[locale]/smp/reject | SPECIFIED (ID only) |
| PG-SMP-ALIQUOTS | Aliquot Management | M02 | /[locale]/smp/aliquots | SPECIFIED (ID only) |
| PG-SMP-QR | QR / Barcode | M02 | /[locale]/smp/qr | SPECIFIED (ID only) |
| PG-PRD-CATALOG | Product Catalog | M03 | /[locale]/prd/catalog | SPECIFIED (ID only) |
| PG-PRD-DETAIL | Product Details | M03 | /[locale]/prd/detail | SPECIFIED (ID only) |
| PG-PRD-MANUF | Manufacturers | M03 | /[locale]/prd/manuf | SPECIFIED (ID only) |
| PG-PRD-IMPORT | Importers / Requesters | M03 | /[locale]/prd/import | SPECIFIED (ID only) |
| PG-PRD-FORMS | Pharmaceutical Forms | M03 | /[locale]/prd/forms | SPECIFIED (ID only) |
| PG-PRD-BATCH | Batches | M03 | /[locale]/prd/batch | SPECIFIED (ID only) |
| PG-PRD-TEST-MATRIX | Product-Test Matrix | M03 | /[locale]/prd/test-matrix | SPECIFIED (ID only) |
| PG-DEPT-DIR | Department Directory | M04 | /[locale]/dept/dir | SPECIFIED (ID only) |
| PG-DEPT-DASH | Department Dashboard | M04 | /[locale]/dept/dash | SPECIFIED (ID only) |
| PG-DEPT-QUEUE | Department Work Queue | M04 | /[locale]/dept/queue | SPECIFIED (ID only) |
| PG-DEPT-CONFIG | Department Configuration | M04 | /[locale]/dept/config | SPECIFIED (ID only) |
| PG-TST-CATALOG | Test Catalog | M05 | /[locale]/tst/catalog | SPECIFIED (ID only) |
| PG-TST-DETAIL | Test Details | M05 | /[locale]/tst/detail | SPECIFIED (ID only) |
| PG-TST-PARAMS | Test Parameters | M05 | /[locale]/tst/params | SPECIFIED (ID only) |
| PG-TST-METHODS | Test Methods | M05 | /[locale]/tst/methods | SPECIFIED (ID only) |
| PG-TST-METHOD-VERSIONS | Method Versions | M05 | /[locale]/tst/method-versions | SPECIFIED (ID only) |
| PG-TST-SOP | SOP Link | M05 | /[locale]/tst/sop | SPECIFIED (ID only) |
| PG-TST-SPECS | Specification List | M06 | /[locale]/tst/specs | SPECIFIED (ID only) |
| PG-TST-SPEC-VERSIONS | Specification Versions | M06 | /[locale]/tst/spec-versions | SPECIFIED (ID only) |
| PG-TST-ASSIGN | Test Assignment | M05 | /[locale]/tst/assign | SPECIFIED (ID only) |
| PG-TST-SCHEDULE | Scheduling | M05 | /[locale]/tst/schedule | SPECIFIED (ID only) |
| PG-TST-QUEUE | Assignment Queue | M05 | /[locale]/tst/queue | SPECIFIED (ID only) |
| PG-SPEC-LIB | Specification Library | M06 | /[locale]/spec/lib | SPECIFIED (ID only) |
| PG-REG-SOURCES | Standard Sources | M17 | /[locale]/reg/sources | SPECIFIED (ID only) |
| PG-REG-EDITIONS | Edition Register | M17 | /[locale]/reg/editions | SPECIFIED (ID only) |
| PG-SPEC-EFFECTIVE | Effective Dates | M06 | /[locale]/spec/effective | SPECIFIED (ID only) |
| PG-SPEC-LIMITS | Limits & Units | M06 | /[locale]/spec/limits | SPECIFIED (ID only) |
| PG-SPEC-COMPARE | Version Comparison | M06 | /[locale]/spec/compare | SPECIFIED (ID only) |
| PG-REG-REFS | Reference Documents | M17 | /[locale]/reg/refs | SPECIFIED (ID only) |
| PG-REG-LICENSE | License / Access Metadata | M17 | /[locale]/reg/license | SPECIFIED (ID only) |
| PG-LES-MY-WORK | My Tasks | M10 | /[locale]/les/my-work | SPECIFIED (ID only) |
| PG-LES-ASSIGNED | Assigned Samples | M10 | /[locale]/les/assigned | SPECIFIED (ID only) |
| PG-LES-RUN | Test Run Workspace | M10 | /[locale]/les/run | SPECIFIED (ID only) |
| PG-LES-STEPS | LES Steps | M10 | /[locale]/les/steps | SPECIFIED (ID only) |
| PG-LES-ELN | ELN Notebook | M10 | /[locale]/les/eln | SPECIFIED (ID only) |
| PG-LES-RESULTS | Result Entry | M10 | /[locale]/les/results | SPECIFIED (ID only) |
| PG-LES-RAW | Raw Data Upload | M10 | /[locale]/les/raw | SPECIFIED (ID only) |
| PG-LES-QC | QC Entry | M10 | /[locale]/les/qc | SPECIFIED (ID only) |
| PG-LES-DEVIATION | Deviation Capture | M10 | /[locale]/les/deviation | SPECIFIED (ID only) |
| PG-LES-HISTORY | Testing History | M10 | /[locale]/les/history | SPECIFIED (ID only) |
| PG-QLT-QC | QC Dashboard | M06 | /[locale]/qlt/qc | SPECIFIED (ID only) |
| PG-QLT-OOS | OOS/OOT Register | M06 | /[locale]/qlt/oos | SPECIFIED (ID only) |
| PG-QLT-OOS-INV | OOS Investigation | M06 | /[locale]/qlt/oos-inv | SPECIFIED (ID only) |
| PG-QLT-ROOT | Root Cause | M06 | /[locale]/qlt/root | SPECIFIED (ID only) |
| PG-QLT-ACTIONS | Investigation Actions | M06 | /[locale]/qlt/actions | SPECIFIED (ID only) |
| PG-QLT-DEV | Deviations | M06 | /[locale]/qlt/dev | SPECIFIED (ID only) |
| PG-QLT-CAPA | CAPA Register | M06 | /[locale]/qlt/capa | SPECIFIED (ID only) |
| PG-QLT-CAPA-EFF | CAPA Effectiveness | M06 | /[locale]/qlt/capa-eff | SPECIFIED (ID only) |
| PG-QLT-QA-REVIEW | QA Review | M06 | /[locale]/qlt/qa-review | SPECIFIED (ID only) |
| PG-RES-INSTRUMENTS | Instrument Register | M07 | /[locale]/res/instruments | SPECIFIED (ID only) |
| PG-RES-PROFILE | Instrument Profile | M07 | /[locale]/res/profile | SPECIFIED (ID only) |
| PG-RES-CAL-SCHED | Calibration Schedule | M07 | /[locale]/res/cal-sched | SPECIFIED (ID only) |
| PG-RES-CALIBRATION | Calibration Records | M07 | /[locale]/res/calibration | SPECIFIED (ID only) |
| PG-RES-MAINT | Maintenance Work Orders | M07 | /[locale]/res/maint | SPECIFIED (ID only) |
| PG-RES-USAGE | Instrument Usage | M19 | /[locale]/res/usage | SPECIFIED (ID only) |
| PG-RES-QUAL | Qualification Status | M07 | /[locale]/res/qual | SPECIFIED (ID only) |
| PG-RES-REAGENT-CAT | Reagent Catalog | M08 | /[locale]/res/reagent-cat | SPECIFIED (ID only) |
| PG-RES-REAGENT-LOTS | Reagent Lots | M08 | /[locale]/res/reagent-lots | SPECIFIED (ID only) |
| PG-RES-STD-CAT | Reference Standards | M08 | /[locale]/res/std-cat | SPECIFIED (ID only) |
| PG-RES-STD-LOTS | Standard Lots | M08 | /[locale]/res/std-lots | SPECIFIED (ID only) |
| PG-RES-STOCK | Inventory Balance | M08 | /[locale]/res/stock | SPECIFIED (ID only) |
| PG-RES-RECEIPT | Receipt | M08 | /[locale]/res/receipt | SPECIFIED (ID only) |
| PG-RES-ISSUE | Issue / Consumption | M08 | /[locale]/res/issue | SPECIFIED (ID only) |
| PG-RES-EXPIRY | Expiry Alerts | M08 | /[locale]/res/expiry | SPECIFIED (ID only) |
| PG-RES-SDS | SDS | M08 | /[locale]/res/sds | SPECIFIED (ID only) |
| PG-RES-COLUMNS | Chromatography Columns | M07 | /[locale]/res/columns | SPECIFIED (ID only) |
| PG-RES-COLUMN-USAGE | Column Usage | M07 | /[locale]/res/column-usage | SPECIFIED (ID only) |
| PG-STB-PROTOCOLS | Stability Protocols | M09 | /[locale]/stb/protocols | SPECIFIED (ID only) |
| PG-STB-STUDIES | Studies | M09 | /[locale]/stb/studies | SPECIFIED (ID only) |
| PG-STB-BATCHES | Batches | M09 | /[locale]/stb/batches | SPECIFIED (ID only) |
| PG-STB-CHAMBERS | Chambers / Conditions | M09 | /[locale]/stb/chambers | SPECIFIED (ID only) |
| PG-STB-TIMEPOINTS | Timepoints | M09 | /[locale]/stb/timepoints | SPECIFIED (ID only) |
| PG-STB-SCHEDULE | Scheduled Tests | M09 | /[locale]/stb/schedule | SPECIFIED (ID only) |
| PG-STB-RESULTS | Stability Results | M09 | /[locale]/stb/results | SPECIFIED (ID only) |
| PG-STB-TRENDS | Trend Charts | M09 | /[locale]/stb/trends | SPECIFIED (ID only) |
| PG-STB-REPORTS | Stability Reports | M09 | /[locale]/stb/reports | SPECIFIED (ID only) |
| PG-REV-INBOX | Review Inbox | M11 | /[locale]/rev/inbox | SPECIFIED (ID only) |
| PG-REV-TECH | Technical Review | M11 | /[locale]/rev/tech | SPECIFIED (ID only) |
| PG-REV-APPROVAL | Approval Queue | M11 | /[locale]/rev/approval | SPECIFIED (ID only) |
| PG-REV-SIGN | Signature Capture | M11 | /[locale]/rev/sign | SPECIFIED (ID only) |
| PG-COA-BUILDER | CoA Builder / Preview | M12 | /[locale]/coa/builder | SPECIFIED (ID only) |
| PG-COA-VERSIONS | CoA Versions | M12 | /[locale]/coa/versions | SPECIFIED (ID only) |
| PG-COA-VERIFY | QR Verification | M12 | /[locale]/coa/verify | SPECIFIED (ID only) |
| PG-COA-REVOKE | Revocation History | M12 | /[locale]/coa/revoke | SPECIFIED (ID only) |
| PG-TRN-MATRIX | Training Matrix | M13 | /[locale]/trn/matrix | SPECIFIED (ID only) |
| PG-TRN-COURSES | Training Courses | M13 | /[locale]/trn/courses | SPECIFIED (ID only) |
| PG-TRN-COMPETENCY | Analyst Competency | M13 | /[locale]/trn/competency | SPECIFIED (ID only) |
| PG-TRN-METHOD-AUTH | Method Authorization | M13 | /[locale]/trn/method-auth | SPECIFIED (ID only) |
| PG-TRN-INST-AUTH | Instrument Authorization | M13 | /[locale]/trn/inst-auth | SPECIFIED (ID only) |
| PG-TRN-EXPIRY | Expiry / Recertification | M13 | /[locale]/trn/expiry | SPECIFIED (ID only) |
| PG-RPT-INTAKE | Report: Sample Intake | M14 | /[locale]/rpt/intake | SPECIFIED (ID only) |
| PG-RPT-STATUS | Report: Sample Status | M14 | /[locale]/rpt/status | SPECIFIED (ID only) |
| PG-RPT-TAT | Report: TAT | M14 | /[locale]/rpt/tat | SPECIFIED (ID only) |
| PG-RPT-OOS | Report: OOS/OOT | M14 | /[locale]/rpt/oos | SPECIFIED (ID only) |
| PG-RPT-QC | Report: QC | M14 | /[locale]/rpt/qc | SPECIFIED (ID only) |
| PG-RPT-PRODUCTIVITY | Report: Analyst Productivity | M14 | /[locale]/rpt/productivity | SPECIFIED (ID only) |
| PG-RPT-INSTR | Report: Instrument Utilization | M14 | /[locale]/rpt/instr | SPECIFIED (ID only) |
| PG-RPT-REAGENT | Report: Reagent Consumption | M14 | /[locale]/rpt/reagent | SPECIFIED (ID only) |
| PG-RPT-STABILITY | Report: Stability | M14 | /[locale]/rpt/stability | SPECIFIED (ID only) |
| PG-RPT-COA | Report: CoA | M14 | /[locale]/rpt/coa | SPECIFIED (ID only) |
| PG-RPT-CUSTODY | Report: Custody | M16 | /[locale]/rpt/custody | SPECIFIED (ID only) |
| PG-RPT-AUDIT | Report: Audit | M15 | /[locale]/rpt/audit | SPECIFIED (ID only) |
| PG-AI-CHAT | Chat / Ask | M18 | /[locale]/ai/chat | SPECIFIED (ID only) |
| PG-AI-SEARCH | Search Results | M18 | /[locale]/ai/search | SPECIFIED (ID only) |
| PG-AI-SOURCES | Source Viewer | M18 | /[locale]/ai/sources | SPECIFIED (ID only) |
| PG-AI-PDF | PDF Extraction | M18 | /[locale]/ai/pdf | SPECIFIED (ID only) |
| PG-AI-OOS | OOS Summary | M18 | /[locale]/ai/oos | SPECIFIED (ID only) |
| PG-AI-INSIGHTS | Management Insights | M18 | /[locale]/ai/insights | SPECIFIED (ID only) |
| PG-AI-FEEDBACK | Feedback / Confidence | M18 | /[locale]/ai/feedback | SPECIFIED (ID only) |
| PG-OFF-STATUS | Offline Status | M20 | /[locale]/off/status | SPECIFIED (ID only) |
| PG-OFF-CACHE | Cached Work Queue | M20 | /[locale]/off/cache | SPECIFIED (ID only) |
| PG-OFF-DRAFTS | Local Drafts | M20 | /[locale]/off/drafts | SPECIFIED (ID only) |
| PG-OFF-QUEUE | Sync Queue | M20 | /[locale]/off/queue | SPECIFIED (ID only) |
| PG-OFF-CONFLICTS | Conflict Resolution | M20 | /[locale]/off/conflicts | SPECIFIED (ID only) |
| PG-OFF-FAILED | Failed Sync | M20 | /[locale]/off/failed | SPECIFIED (ID only) |
| PG-OFF-HISTORY | Sync History | M20 | /[locale]/off/history | SPECIFIED (ID only) |
| PG-OFF-POLICY | Device Data Policy | M20 | /[locale]/off/policy | SPECIFIED (ID only) |
| PG-VAL-PROJECT | Validation Project | M21 | /[locale]/val/project | SPECIFIED (ID only) |
| PG-VAL-URS | URS | M21 | /[locale]/val/urs | SPECIFIED (ID only) |
| PG-VAL-FS | FS | M21 | /[locale]/val/fs | SPECIFIED (ID only) |
| PG-VAL-DS | DS | M21 | /[locale]/val/ds | SPECIFIED (ID only) |
| PG-VAL-RISK | Risk Register | M21 | /[locale]/val/risk | SPECIFIED (ID only) |
| PG-VAL-TRACE | Traceability Matrix | M21 | /[locale]/val/trace | SPECIFIED (ID only) |
| PG-VAL-PROTOCOLS | Test Protocols | M21 | /[locale]/val/protocols | SPECIFIED (ID only) |
| PG-VAL-IQ | IQ | M21 | /[locale]/val/iq | SPECIFIED (ID only) |
| PG-VAL-OQ | OQ | M21 | /[locale]/val/oq | SPECIFIED (ID only) |
| PG-VAL-PQ | PQ | M21 | /[locale]/val/pq | SPECIFIED (ID only) |
| PG-VAL-EVIDENCE | Evidence Repository | M21 | /[locale]/val/evidence | SPECIFIED (ID only) |
| PG-VAL-CHANGE | Change Control | M21 | /[locale]/val/change | SPECIFIED (ID only) |
| PG-VAL-SUMMARY | Validation Summary | M21 | /[locale]/val/summary | SPECIFIED (ID only) |
| PG-ADM-USERS | Users | M15 | /[locale]/adm/users | SPECIFIED (ID only) |
| PG-ADM-ROLES | Roles | M15 | /[locale]/adm/roles | SPECIFIED (ID only) |
| PG-ADM-PERM | Permissions | M15 | /[locale]/adm/perm | SPECIFIED (ID only) |
| PG-ADM-ROLEMATRIX | Role Matrix | M15 | /[locale]/adm/rolematrix | SPECIFIED (ID only) |
| PG-ADM-DEPTS | Departments | M24 | /[locale]/adm/depts | SPECIFIED (ID only) |
| PG-ADM-SITES | Sites / Branches | M24 | /[locale]/adm/sites | SPECIFIED (ID only) |
| PG-ADM-WORKFLOW | Workflow Configuration | M23 | /[locale]/adm/workflow | SPECIFIED (ID only) |
| PG-ADM-SETTINGS | System Settings | M15 | /[locale]/adm/settings | SPECIFIED (ID only) |
| PG-DOC-CONTROL | Document Control | M22 | /[locale]/doc/control | SPECIFIED (ID only) |
| PG-DOC-LIBRARY | Document Library | M22 | /[locale]/doc/library | SPECIFIED (ID only) |
| PG-DOC-REVIEW | Document Review & Approval | M22 | /[locale]/doc/review | SPECIFIED (ID only) |
| PG-DOC-TRAINING | Document Training Assignment | M22 | /[locale]/doc/training | SPECIFIED (ID only) |
| PG-ADM-AUDIT | Audit Trail | M15 | /[locale]/adm/audit | SPECIFIED (ID only) |
| PG-ADM-LOGINS | Login History | M15 | /[locale]/adm/logins | SPECIFIED (ID only) |
| PG-ADM-BACKUP | Backup / Restore Status | M15 | /[locale]/adm/backup | SPECIFIED (ID only) |
| PG-ADM-MONITOR | Monitoring | M15 | /[locale]/adm/monitor | SPECIFIED (ID only) |
| PG-ADM-FLAGS | Feature Flags | M15 | /[locale]/adm/flags | SPECIFIED (ID only) |
| PG-NOTIF-INBOX | Notifications (ADD page ID, not in MBS catalog) | M23 | /[locale]/notif/inbox | SPECIFIED (ID only) |
| PG-ADM-IMPORT | Import / Export (ADD page ID, not in MBS catalog) | M24 | /[locale]/adm/import | SPECIFIED (ID only) |
| PG-SEC-SETTINGS | Security Settings (Readiness §4 prefix SEC) | M15 | /[locale]/sec/settings | SPECIFIED (ID only) |

Total Page IDs: 173. Catalog pages from MBS 15.2 plus ADD page IDs flagged in name. Pages in the MBS catalog that are not yet split into atomic pages (for example, 'Report: …' and 'Department Dashboard') are indexed here at page level; further splitting is part of Phase 7.
