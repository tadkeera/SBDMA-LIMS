# SBDMA-LIMS — Requirements Traceability Matrix (RTM)

Version: 1.0 (Phase 2 draft) · Date: 2026-12-27 · Governing source: Master Build Specification V1.1 (MBS) + SRS V1.0 (in Annex B) + Readiness Package V1.1 (ADD/PG/AT-15..34).

**Status rules (prompt §6, MBS §3):** `SPECIFIED` = requirement traced to module/page/role/entity and a test ID exists in plan. `Test` column = `NOT EXECUTED` for every row. No row is VERIFIED until a test is run and evidence is recorded. Phase 2 does not claim any implementation.

**Trace chain:** Source → Requirement ID → Module → Page ID → Role → Workflow → Entity → API/Service → Test → Evidence. Columns for API and Evidence are filled as Phases 5–13 deliver them.

## 1. Functional requirements FR-001..FR-050 (SRS §6 / MBS 15.6)

| Req ID | Priority | Feature | Module | Page IDs | Role(s) | Entities | Test link | Status | Test run |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FR-001 | P0 | طلبات الفحص | M02 Sample Management | PG-SMP-REQ-NEW, PG-SMP-REQ-LIST | Sample Reception Officer | test_requests, requesters | AT-01 | SPECIFIED | NOT EXECUTED |
| FR-002 | P0 | استلام العينات | M02 Sample Management | PG-SMP-INTAKE, PG-SMP-ACCESSION | Sample Reception Officer | samples, sample_containers, chain_of_custody_events | AT-01, AT-02 | SPECIFIED | NOT EXECUTED |
| FR-003 | P0 | معرف العينة | M02 Sample Management | PG-SMP-REGISTER, PG-SMP-QR | Sample Reception Officer | samples | AT-01 | SPECIFIED | NOT EXECUTED |
| FR-004 | P0 | منع التكرار | M02 Sample Management | PG-SMP-INTAKE | Sample Reception Officer | samples, batches | T-FR-004 (to author) | SPECIFIED | NOT EXECUTED |
| FR-005 | P0 | ملف العينة | M02 Sample Management | PG-SMP-DETAIL, PG-SMP-TIMELINE | Role-scoped (see RBAC matrix) | samples, test_assignments, test_results | AT-01 | SPECIFIED | NOT EXECUTED |
| FR-006 | P1 | التكويد السري | M02 Sample Management | PG-SMP-DETAIL, PG-LES-ASSIGNED | Analyst (blinded view) | samples, requesters | BR-15 test (to author) | SPECIFIED | NOT EXECUTED |
| FR-007 | P1 | تقسيم العينة | M02 Sample Management | PG-SMP-ALIQUOTS | Sample Reception Officer | sample_aliquots | T-FR-007 (to author) | SPECIFIED | NOT EXECUTED |
| FR-008 | P0 | تتبع الحركة | M02 Sample Management | PG-SMP-MOVEMENT, PG-SMP-LOCATIONS | Sample Reception Officer | sample_movements, locations | T-FR-008 (to author) | SPECIFIED | NOT EXECUTED |
| FR-009 | P0 | سجل المنتجات | M03 Product & Pharmaceutical Registry | PG-PRD-CATALOG, PG-PRD-DETAIL, PG-PRD-MANUF, PG-PRD-IMPORT, PG-PRD-FORMS, PG-PRD-BATCH | Department Manager / Reception | products, manufacturers, batches | T-FR-009 (to author) | SPECIFIED | NOT EXECUTED |
| FR-010 | P0 | كتالوج الاختبارات | M05 Test Management | PG-TST-CATALOG, PG-TST-DETAIL, PG-TST-PARAMS | Department Manager | test_definitions, units_of_measure | T-FR-010 (to author) | SPECIFIED | NOT EXECUTED |
| FR-011 | P0 | طرق التحليل | M05 Test Management | PG-TST-METHODS, PG-TST-METHOD-VERSIONS, PG-TST-SOP | QA Officer / Department Manager | test_methods, method_versions, documents | T-FR-011 (to author) | SPECIFIED | NOT EXECUTED |
| FR-012 | P0 | المواصفات | M06 Specification & OOS Engine | PG-TST-SPECS, PG-TST-SPEC-VERSIONS, PG-SPEC-LIMITS | QA Officer | specifications, specification_versions, specification_limits | AT-06 (partial) | SPECIFIED | NOT EXECUTED |
| FR-013 | P0 | إسناد الاختبارات | M05 Test Management | PG-TST-ASSIGN, PG-TST-SCHEDULE, PG-TST-QUEUE | Department Manager | test_assignments | AT-03 | SPECIFIED | NOT EXECUTED |
| FR-014 | P1 | كفاءة المحلل | M13 Inventory & Training | PG-TRN-COMPETENCY, PG-TRN-METHOD-AUTH | Training Coordinator | training/competency entities NOT in 52-entity list (GAP-02) | AT-05 (partial) | SPECIFIED | NOT EXECUTED |
| FR-015 | P0 | جاهزية الجهاز | M07 Instrument Management | PG-RES-INSTRUMENTS, PG-RES-CALIBRATION, PG-RES-QUAL | Instrument Officer | instruments, instrument_calibrations, instrument_maintenance | AT-04 | SPECIFIED | NOT EXECUTED |
| FR-016 | P0 | جاهزية المواد | M08 Reagent & Reference Standards | PG-RES-REAGENT-LOTS, PG-RES-STD-LOTS, PG-RES-EXPIRY | Inventory Officer | reagent_lots, standard_lots | T-FR-016 (to author) | SPECIFIED | NOT EXECUTED |
| FR-017 | P0 | جاهزية الطريقة | M05 Test Management | PG-TST-METHOD-VERSIONS, PG-DOC-LIBRARY | QA Officer | method_versions, documents | AT-03 (partial) | SPECIFIED | NOT EXECUTED |
| FR-018 | P0 | تسجيل النتائج | M10 ELN & LES | PG-LES-RESULTS, PG-LES-RUN | Laboratory Analyst | test_runs, test_results | AT-06 | SPECIFIED | NOT EXECUTED |
| FR-019 | P1 | الحسابات | M10 ELN & LES | PG-LES-RESULTS | Laboratory Analyst | test_results (calculation version entity NOT in 52 list) | AT-06 (partial) | SPECIFIED | NOT EXECUTED |
| FR-020 | P1 | البيانات الخام | M10 ELN & LES | PG-LES-RAW | Laboratory Analyst | documents / file metadata (Storage) | T-FR-020 (to author) | SPECIFIED | NOT EXECUTED |
| FR-021 | P1 | QC | M10 ELN & LES | PG-QLT-QC, PG-LES-QC | Laboratory Analyst / QA Officer | qc_runs | T-FR-021 (to author) | SPECIFIED | NOT EXECUTED |
| FR-022 | P0 | كشف OOS | M06 Specification & OOS Engine | PG-QLT-OOS, PG-DASH-OOS | System rule + QA Officer | oos_cases, quality_events | AT-07 | SPECIFIED | NOT EXECUTED |
| FR-023 | P2 | كشف OOT | M06 Specification & OOS Engine | PG-QLT-OOS | QA Officer | quality_events | T-FR-023 (deferred rule set) | SPECIFIED | NOT EXECUTED |
| FR-024 | P0 | تحقيق OOS | M06 Specification & OOS Engine | PG-QLT-OOS-INV, PG-QLT-ROOT, PG-QLT-ACTIONS | QA Officer | oos_cases, investigation_actions | AT-07 | SPECIFIED | NOT EXECUTED |
| FR-025 | P0 | إعادة الاختبار | M10 ELN & LES | PG-LES-RUN, PG-TST-ASSIGN | Department Manager (approval) / Analyst | test_runs | AT-08 | SPECIFIED | NOT EXECUTED |
| FR-026 | P1 | الانحرافات وCAPA | M06 (Quality pages) Specification & OOS Engine | PG-QLT-DEV, PG-QLT-CAPA, PG-QLT-CAPA-EFF | QA Officer | deviations, capa_actions | T-FR-026 (to author; module placement = DEC-15) | SPECIFIED | NOT EXECUTED |
| FR-027 | P0 | المراجعة الفنية | M11 Review & Approval | PG-REV-INBOX, PG-REV-TECH | Technical Reviewer | result_reviews | AT-09 (partial) | SPECIFIED | NOT EXECUTED |
| FR-028 | P0 | الاعتماد | M11 Review & Approval | PG-REV-APPROVAL, PG-REV-SIGN | Authorized Approver | result_reviews, electronic_signatures | AT-09 | SPECIFIED | NOT EXECUTED |
| FR-029 | P0 | فصل الواجبات | M11 Review & Approval | PG-REV-APPROVAL | Server policy (all reviewers) | result_reviews | AT-09 | SPECIFIED | NOT EXECUTED |
| FR-030 | P0 | سجل التدقيق | M15 System Administration & Audit | PG-ADM-AUDIT, PG-RPT-AUDIT | Auditor (read), system (write) | audit_events | AT-10 | SPECIFIED | NOT EXECUTED |
| FR-031 | P0 | شهادة التحليل | M12 Certificate of Analysis | PG-COA-BUILDER, PG-COA-VERSIONS | Authorized Approver | certificates, certificate_versions | AT-11 | SPECIFIED | NOT EXECUTED |
| FR-032 | P0 | التحقق من الشهادة | M12 Certificate of Analysis | PG-COA-VERIFY | Public (limited) / all roles | certificates | AT-12 | SPECIFIED | NOT EXECUTED |
| FR-033 | P1 | إبطال/استبدال الشهادة | M12 Certificate of Analysis | PG-COA-REVOKE, PG-COA-VERSIONS | Authorized Approver | certificate_versions | T-FR-033 (to author) | SPECIFIED | NOT EXECUTED |
| FR-034 | P0 | إدارة الأجهزة | M07 Instrument Management | PG-RES-INSTRUMENTS, PG-RES-PROFILE | Instrument Officer | instruments | T-FR-034 (to author) | SPECIFIED | NOT EXECUTED |
| FR-035 | P0 | المعايرة | M07 Instrument Management | PG-RES-CAL-SCHED, PG-RES-CALIBRATION | Instrument Officer | instrument_calibrations | AT-04 | SPECIFIED | NOT EXECUTED |
| FR-036 | P0 | الكواشف | M08 Reagent & Reference Standards | PG-RES-REAGENT-CAT, PG-RES-REAGENT-LOTS, PG-RES-ISSUE, PG-RES-RECEIPT | Inventory Officer | reagents, reagent_lots, inventory_transactions | T-FR-036 (to author) | SPECIFIED | NOT EXECUTED |
| FR-037 | P1 | المواد القياسية | M08 Reagent & Reference Standards | PG-RES-STD-CAT, PG-RES-STD-LOTS | Inventory Officer | reference_standards, standard_lots | T-FR-037 (to author) | SPECIFIED | NOT EXECUTED |
| FR-038 | P1 | الأعمدة والمستهلكات | M07 Instrument Management | PG-RES-COLUMNS, PG-RES-COLUMN-USAGE | Instrument Officer | chromatography_columns, column_usage_events | T-FR-038 (to author) | SPECIFIED | NOT EXECUTED |
| FR-039 | P2 | الثباتية | M09 Stability Management | PG-STB-PROTOCOLS, PG-STB-STUDIES, PG-STB-TIMEPOINTS, PG-STB-TRENDS | QA Officer | stability_studies, stability_timepoints | T-FR-039 (deferred) | SPECIFIED | NOT EXECUTED |
| FR-040 | P1 | ELN/LES | M10 ELN & LES | PG-LES-STEPS, PG-LES-ELN | Laboratory Analyst | ELN entities NOT in 52 list (GAP-02) | T-FR-040 (to author) | SPECIFIED | NOT EXECUTED |
| FR-041 | P1 | إدارة الوثائق | M22 Documents & SOP Management | PG-DOC-LIBRARY, PG-DOC-REVIEW, PG-DOC-CONTROL | QA Officer | documents | T-FR-041 (to author) | SPECIFIED | NOT EXECUTED |
| FR-042 | P1 | الإشعارات | M23 Notifications & Workflow | PG-NOTIF-INBOX (ADD page ID) | System / recipient | notifications | T-FR-042 (to author) | SPECIFIED | NOT EXECUTED |
| FR-043 | P0 | لوحة القيادة | M01 Executive Dashboard | PG-DASH-EXEC, PG-DASH-DEPT, PG-DASH-KPI, PG-DASH-WORKLOAD | Laboratory Director | views over operational tables | T-FR-043 (to author) | SPECIFIED | NOT EXECUTED |
| FR-044 | P0 | التقارير | M14 Reports & Analytics | PG-RPT-* (12 report pages) | Auditor / role-scoped | views + export log | T-FR-044 (to author) | SPECIFIED | NOT EXECUTED |
| FR-045 | P0 | المستخدمون والصلاحيات | M15 System Administration & Audit | PG-ADM-USERS, PG-ADM-ROLES, PG-ADM-PERM, PG-ADM-ROLEMATRIX | Super Administrator | roles, permissions, user_roles, role_permissions | AT-13 (partial) | SPECIFIED | NOT EXECUTED |
| FR-046 | P1 | الفروع والأقسام | M24 Multi-Site & Integration | PG-ADM-SITES, PG-ADM-DEPTS, PG-DEPT-DIR | Super Administrator | sites, departments | T-FR-046 (to author) | SPECIFIED | NOT EXECUTED |
| FR-047 | P0 | النسخ الاحتياطي | M15 System Administration & Audit | PG-ADM-BACKUP | Super Administrator | platform backup (Supabase) + restore procedure | AT-14 | SPECIFIED | NOT EXECUTED |
| FR-048 | P1 | الاستيراد/التصدير | M24 Multi-Site & Integration | PG-ADM-IMPORT (ADD page ID) | Super Administrator | import batch entity NOT in 52 list | T-FR-048 (to author) | SPECIFIED | NOT EXECUTED |
| FR-049 | P2 | Offline محدود | M20 Offline-First Operations (ADD) | PG-OFF-STATUS, PG-OFF-QUEUE, PG-OFF-CONFLICTS | Analyst (limited) | sync_devices, sync_queue_items, sync_conflicts | AT-24, AT-25, AT-26 | SPECIFIED | NOT EXECUTED |
| FR-050 | P2 | مساعد معرفة | M18 AI Laboratory Assistant (ADD) | PG-AI-CHAT, PG-AI-SOURCES | All roles (ACL-scoped) | ai_sources, ai_chunks, ai_retrieval_citations | AT-18, AT-19, AT-20, AT-21 | SPECIFIED | NOT EXECUTED |

## 2. Business rules BR-01..BR-15 (SRS §7 / MBS 15.7)

| Req ID | Rule | Module | Enforcement point (page / API) | Entity / field | Test link | Status | Test run |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BR-01 | لا يبدأ الاختبار حتى تنجح بوابات جاهزية المحلل والجهاز والطريقة والمواد وQC | M05/M07/M08 | PG-LES-RUN, PG-TST-ASSIGN | test_assignments | AT-04, AT-05 | SPECIFIED | NOT EXECUTED |
| BR-02 | الاستثناء بسياسة معتمدة وصاحب صلاحية وسبب ونطاق ومدة وسجل | M15 | PG-ADM-SETTINGS (policy exception, page ID to confirm) | audit_events | T-BR-02 (to author) | SPECIFIED | NOT EXECUTED |
| BR-03 | تثبيت نسخة المواصفة وقت الاختبار | M06 | PG-TST-SPEC-VERSIONS | test_assignments.spec_version_id | AT-06 | SPECIFIED | NOT EXECUTED |
| BR-04 | حفظ النتيجة مع الوحدة والدقة والمدخلات والطريقة والمصدر والوقت | M10 | PG-LES-RESULTS | test_results | AT-06 | SPECIFIED | NOT EXECUTED |
| BR-05 | لا استبدال صامت لنتيجة معتمدة؛ التصحيح بإصدار جديد | M10 | PG-LES-RESULTS | test_results.version_no | AT-10 | SPECIFIED | NOT EXECUTED |
| BR-06 | OOS يمنع الاعتماد/الشهادة حتى إغلاق التحقيق | M06/M11/M12 | PG-QLT-OOS, PG-REV-APPROVAL, PG-COA-BUILDER | oos_cases | AT-07, AT-11 | SPECIFIED | NOT EXECUTED |
| BR-07 | إعادة الاختبار لا تمحو النتيجة الأصلية | M10 | PG-LES-RUN | test_runs | AT-08 | SPECIFIED | NOT EXECUTED |
| BR-08 | لا شهادة قبل اكتمال الاختبارات والمراجعات والاعتمادات | M12 | PG-COA-BUILDER | certificates | AT-11 | SPECIFIED | NOT EXECUTED |
| BR-09 | رقم وإصدار وبصمة وحالة تحقق لكل شهادة | M12 | PG-COA-VERSIONS, PG-COA-VERIFY | certificate_versions.content_hash | AT-12 | SPECIFIED | NOT EXECUTED |
| BR-10 | التحقق من الصلاحية على الخادم لكل عملية حساسة | All | All API routes | — | AT-13, AT-33 | SPECIFIED | NOT EXECUTED |
| BR-11 | مدير النظام لا يكتسب صلاحية تغيير النتائج أو اعتمادها | M15/M11 | PG-ADM-ROLES, PG-REV-APPROVAL | roles, permissions | T-BR-11 (to author) | SPECIFIED | NOT EXECUTED |
| BR-12 | كل حدث حساس يسجل actor/timestamp/action/record/reason/correlation ID | M15 | PG-ADM-AUDIT | audit_events | AT-10 | SPECIFIED | NOT EXECUTED |
| BR-13 | الأوقات UTC وعرض حسب منطقة الموقع | Global | All date displays | all *_at columns | T-BR-13 (to author) | SPECIFIED | NOT EXECUTED |
| BR-14 | تسجيل الوحدات وقواعد التحويل والدقة؛ منع التحويل الضمني | M06 | PG-SPEC-LIMITS | units_of_measure | T-BR-14 (to author) | SPECIFIED | NOT EXECUTED |
| BR-15 | تطبيق Blinding على الواجهة وAPI والتقارير والبحث | M02 | PG-SMP-DETAIL, PG-RPT-* | samples | T-BR-15 (to author) | SPECIFIED | NOT EXECUTED |

## 3. Non-functional requirements NFR-01..NFR-18 (SRS §8 / MBS 15.8)

NFR values marked as *preliminary* in MBS §11 need measurement baseline before becoming acceptance criteria.

| Req ID | Requirement | Planned verification | Status | Test run |
| --- | --- | --- | --- | --- |
| NFR-01 | الأداء ≤2.5s للعمليات الاعتيادية (هدف أولي) | PERF-01 (load profile to define) | SPECIFIED | NOT EXECUTED |
| NFR-02 | التوافر 99.5% شهرياً (هدف أولي) | OPS-01 (monitoring evidence) | SPECIFIED | NOT EXECUTED |
| NFR-03 | التوسع دون إعادة بناء | PERF-02 (volume test) | SPECIFIED | NOT EXECUTED |
| NFR-04 | TLS، تشفير، إدارة أسرار، MFA للأدوار الحساسة | SEC-01 | SPECIFIED | NOT EXECUTED |
| NFR-05 | RBAC دقيق بنطاق موقع/قسم/سياق | SEC-02 + AT-13 | SPECIFIED | NOT EXECUTED |
| NFR-06 | قيود DB، ACID، مفاتيح أجنبية، منع التكرار | DB-01 (constraint tests) | SPECIFIED | NOT EXECUTED |
| NFR-07 | سجل تدقيق append-only محمي | AT-10 + DB-02 (no UPDATE/DELETE grant) | SPECIFIED | NOT EXECUTED |
| NFR-08 | عربي/إنجليزي، RTL/LTR، تصميم متجاوب | UI-01 | SPECIFIED | NOT EXECUTED |
| NFR-09 | WCAG 2.1 AA قدر الإمكان | UI-02 | SPECIFIED | NOT EXECUTED |
| NFR-10 | متصفحات مؤسسية حديثة (الحد الأدنى يحدد) | UI-03 | SPECIFIED | NOT EXECUTED |
| NFR-11 | عدم ربط منطق المجال بـ Supabase/Vercel | ARCH-01 (portability check) + AT-34 | SPECIFIED | NOT EXECUTED |
| NFR-12 | RPO/RTO محددة واختبار استعادة دوري | AT-14 (RPO/RTO values to define) | SPECIFIED | NOT EXECUTED |
| NFR-13 | TypeScript، وحدات واضحة، اختبارات، توثيق | BUILD-01 (typecheck/lint/test) | SPECIFIED | NOT EXECUTED |
| NFR-14 | سجلات ومقاييس وتنبيهات دون تسريب أسرار | OPS-02 | SPECIFIED | NOT EXECUTED |
| NFR-15 | تقليل البيانات الشخصية وضبط التصدير والاحتفاظ | SEC-03 | SPECIFIED | NOT EXECUTED |
| NFR-16 | ترجمة مركزية وتنسيق أرقام وتواريخ واتجاه | UI-04 | SPECIFIED | NOT EXECUTED |
| NFR-17 | خطة انقطاع الشبكة والتشغيل البديل | AT-24, AT-25, AT-26 | SPECIFIED | NOT EXECUTED |
| NFR-18 | إنتاج أدلة IQ/OQ/PQ ومصفوفة تتبع | VAL-01 (validation pack) | SPECIFIED | NOT EXECUTED |

## 4. Six enterprise extensions ADD (Readiness §5–6; MBS 2.5 — must not be dropped)

| Req ID | Extension | Module | Page IDs | Entities (proposed) | Acceptance tests | Workflow | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ADD-COC | Digital Chain of Custody | M16 Digital Chain of Custody (ADD) | PG-SMP-COC, PG-RPT-CUSTODY | custody_events, custody_acknowledgements, custody_condition_codes | AT-30, AT-31, AT-32 | WF-COC-01 | SPECIFIED |
| ADD-REG | Regulatory Specifications Library | M17 Regulatory Specifications Library (ADD) | PG-REG-SOURCES, PG-REG-EDITIONS, PG-REG-REFS, PG-REG-LICENSE, PG-REG-LIMITS | regulatory_sources, regulatory_editions, regulatory_references, regulatory_spec_links, regulatory_change_reviews | AT-15, AT-16, AT-17 | WF-REG-01 | SPECIFIED |
| ADD-AI | AI Laboratory Assistant & Governance | M18 AI Laboratory Assistant (ADD) | PG-AI-CHAT, PG-AI-SEARCH, PG-AI-SOURCES, PG-AI-PDF, PG-AI-OOS, PG-AI-INSIGHTS, PG-AI-FEEDBACK | ai_sources, ai_chunks, ai_sessions, ai_messages, ai_retrieval_citations, ai_feedback_evaluations, ai_model_registry, ai_policy_events | AT-18, AT-19, AT-20, AT-21 | WF-AI-01 | SPECIFIED |
| ADD-RES | Laboratory Resource Intelligence | M19 Laboratory Resource Intelligence (ADD) | PG-RES-USAGE, PG-RES-QUAL, PG-DASH-WORKLOAD | resource_status_snapshots, analyst_capacity_snapshots, resource_alerts, bottleneck_observations | AT-22, AT-23 | WF-RES-01 | SPECIFIED |
| ADD-OFF | Offline-First Operations & Sync | M20 Offline-First Operations (ADD) | PG-OFF-STATUS, PG-OFF-CACHE, PG-OFF-DRAFTS, PG-OFF-QUEUE, PG-OFF-CONFLICTS, PG-OFF-FAILED, PG-OFF-HISTORY, PG-OFF-POLICY | sync_devices, sync_queue_items, sync_conflicts, sync_audit_events, offline_policy_rules | AT-24, AT-25, AT-26 | WF-OFF-01 | SPECIFIED |
| ADD-VAL | Validation & Compliance Management | M21 Validation & Compliance Management (ADD) | PG-VAL-PROJECT, PG-VAL-URS, PG-VAL-FS, PG-VAL-DS, PG-VAL-RISK, PG-VAL-TRACE, PG-VAL-PROTOCOLS, PG-VAL-IQ, PG-VAL-OQ, PG-VAL-PQ, PG-VAL-EVIDENCE, PG-VAL-CHANGE, PG-VAL-SUMMARY | validation_projects, validation_documents, validation_requirements, validation_tests, validation_evidence, validation_trace_links, change_controls, validation_deviations | AT-27, AT-28, AT-29 | WF-VAL-01 | SPECIFIED |

## 5. Acceptance tests AT-01..AT-34

AT-01..AT-14 are original (MBS 15.12). AT-15..AT-34 are added by Readiness §8 to cover the six extensions and RBAC/portability.

| Test ID | Scope | Scenario / expected | Origin | Status |
| --- | --- | --- | --- | --- |
| AT-01 | Sample Registration | Unique ID, label, intake log, audit, searchable | MBS 15.12 | NOT EXECUTED |
| AT-02 | Sample Rejection | Blocked or rejected with reason; event saved | MBS 15.12 | NOT EXECUTED |
| AT-03 | Test Assignment | Method and spec versions approved; analyst and department linked | MBS 15.12 | NOT EXECUTED |
| AT-04 | Instrument calibration expired | Start blocked, reason shown, attempt logged | MBS 15.12 | NOT EXECUTED |
| AT-05 | Unqualified analyst | Assignment/execution blocked per competency | MBS 15.12 | NOT EXECUTED |
| AT-06 | Result within spec | Pass calculated per comparator, unit and spec version | MBS 15.12 | NOT EXECUTED |
| AT-07 | OOS result | OOS opened, approval/CoA blocked, original result kept | MBS 15.12 | NOT EXECUTED |
| AT-08 | Retest | New run with reason and approval; prior results kept | MBS 15.12 | NOT EXECUTED |
| AT-09 | Review & approval | Self-approval blocked; signature recorded | MBS 15.12 | NOT EXECUTED |
| AT-10 | Edit after approval | Silent edit blocked; correction path/version required | MBS 15.12 | NOT EXECUTED |
| AT-11 | CoA issue | Blocked until tests and approvals complete | MBS 15.12 | NOT EXECUTED |
| AT-12 | QR verification | Correct status shown without confidential data | MBS 15.12 | NOT EXECUTED |
| AT-13 | Unauthorized access | Server rejects direct API call | MBS 15.12 | NOT EXECUTED |
| AT-14 | Backup restore | Data and files restored consistently; hashes match | MBS 15.12 | NOT EXECUTED |
| AT-15 | Regulatory Library | إضافة مصدر وإصدار ومرجع صحيح | Readiness §8 | NOT EXECUTED |
| AT-16 | Regulatory Library | حد مواصفة بلا مرجع/موافقة يمنع التفعيل الرسمي | Readiness §8 | NOT EXECUTED |
| AT-17 | Regulatory Library | إصدار مرجعي جديد يحفظ التاريخي | Readiness §8 | NOT EXECUTED |
| AT-18 | AI | سؤال عن SOP مسموح بقراءته مع استشهاد | Readiness §8 | NOT EXECUTED |
| AT-19 | AI | سؤال عن وثيقة غير مسموحة بدون تسريب | Readiness §8 | NOT EXECUTED |
| AT-20 | AI | طلب اعتماد/تغيير حد/توقيع يرفض | Readiness §8 | NOT EXECUTED |
| AT-21 | AI | سؤال خارج المصادر يقر بعدم الكفاية | Readiness §8 | NOT EXECUTED |
| AT-22 | Resource Intelligence | جهاز متوقف أو معايرته منتهية يستبعد | Readiness §8 | NOT EXECUTED |
| AT-23 | Resource Intelligence | بيانات قديمة تعرض timestamp وتحذير | Readiness §8 | NOT EXECUTED |
| AT-24 | Offline | إعادة إرسال نفس العملية لا تكرر الأثر | Readiness §8 | NOT EXECUTED |
| AT-25 | Offline | تعارض محلي/خادمي ينشئ conflict | Readiness §8 | NOT EXECUTED |
| AT-26 | Offline | إلغاء صلاحية جهاز قبل المزامنة يرفضها | Readiness §8 | NOT EXECUTED |
| AT-27 | Validation | متطلب URS بلا اختبار يظهر كفجوة | Readiness §8 | NOT EXECUTED |
| AT-28 | Validation | تغيير مؤثر بلا Change Control يمنع النشر | Readiness §8 | NOT EXECUTED |
| AT-29 | Validation | OQ فاشل مع انحراف مفتوح يمنع الإغلاق | Readiness §8 | NOT EXECUTED |
| AT-30 | Chain of Custody | تسليم مع إقرار المستلم | Readiness §8 | NOT EXECUTED |
| AT-31 | Chain of Custody | تعديل حدث سابق ممنوع؛ التصحيح حدث مرتبط | Readiness §8 | NOT EXECUTED |
| AT-32 | Chain of Custody | عدم تطابق حالة العينة يفتح exception | Readiness §8 | NOT EXECUTED |
| AT-33 | RBAC | استدعاء API غير مصرح يرفض من الخادم | Readiness §8 | NOT EXECUTED |
| AT-34 | Portability | migration واستعادة على بيئة محلية | Readiness §8 | NOT EXECUTED |

## 6. Module coverage (24 modules, MBS 15.1)

| Module | Name | Requirements mapped (FR / BR) | Pages (count) | Status |
| --- | --- | --- | --- | --- |
| M01 | Executive Dashboard | FR-043 / — | 5 | SPECIFIED |
| M02 | Sample Management | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 / BR-15 | 12 | SPECIFIED |
| M03 | Product & Pharmaceutical Registry | FR-009 / — | 7 | SPECIFIED |
| M04 | Laboratory Departments | — / — | 4 | SPECIFIED |
| M05 | Test Management | FR-010, FR-011, FR-013, FR-017 / BR-01 | 9 | SPECIFIED |
| M06 | Specification & OOS Engine | FR-012, FR-022, FR-023, FR-024, FR-026 / BR-03, BR-06, BR-14 | 15 | SPECIFIED |
| M07 | Instrument Management | FR-015, FR-034, FR-035, FR-038 / BR-01 | 8 | SPECIFIED |
| M08 | Reagent & Reference Standards | FR-016, FR-036, FR-037 / BR-01 | 9 | SPECIFIED |
| M09 | Stability Management | FR-039 / — | 9 | SPECIFIED |
| M10 | ELN & LES | FR-018, FR-019, FR-020, FR-021, FR-025, FR-040 / BR-04, BR-05, BR-07 | 10 | SPECIFIED |
| M11 | Review & Approval | FR-027, FR-028, FR-029 / BR-06, BR-11 | 4 | SPECIFIED |
| M12 | Certificate of Analysis | FR-031, FR-032, FR-033 / BR-06, BR-08, BR-09 | 4 | SPECIFIED |
| M13 | Inventory & Training | FR-014 / — | 6 | SPECIFIED |
| M14 | Reports & Analytics | FR-044 / — | 10 | SPECIFIED |
| M15 | System Administration & Audit | FR-030, FR-045, FR-047 / BR-02, BR-11, BR-12 | 12 | SPECIFIED |
| M16 | Digital Chain of Custody (ADD) | — / — | 2 | SPECIFIED |
| M17 | Regulatory Specifications Library (ADD) | — / — | 4 | SPECIFIED |
| M18 | AI Laboratory Assistant (ADD) | FR-050 / — | 7 | SPECIFIED |
| M19 | Laboratory Resource Intelligence (ADD) | — / — | 1 | SPECIFIED |
| M20 | Offline-First Operations (ADD) | FR-049 / — | 8 | SPECIFIED |
| M21 | Validation & Compliance Management (ADD) | — / — | 13 | SPECIFIED |
| M22 | Documents & SOP Management | FR-041 / — | 4 | SPECIFIED |
| M23 | Notifications & Workflow | FR-042 / — | 2 | SPECIFIED |
| M24 | Multi-Site & Integration | FR-046, FR-048 / — | 3 | SPECIFIED |

Note: module M06 also carries OOS/Quality pages (QLT) and M10 carries LES pages. Some pages are cross-cutting (CC) or map to two modules; counts reflect the primary module. See C-05.

## 7. Traceability gaps at end of Phase 2

- No row is VERIFIED. All test IDs are planned, not written (except AT-01..34 which are defined, not automated).
- Several FRs point to entities not in the 52-entity list (see C-06, C-07). These are tracked in GAP-02.
- Roles on pages are inherited from the role catalog; detailed per-action permissions are pending (GAP-15).

## OQ acceptance tests (added 2026-12-28)
- Protocol: `docs/validation/OQ_ACCEPTANCE_TEST_PLAN_AT01_34.md` (SBDMA-LIMS-VAL-OQ-001 v1.0). Master table: `docs/validation/OQ_AT01_34_MASTER.csv`.
- Automated layers for AT-01..AT-34: `tests/db/oq_db_checks.sql` (DB catalog), `web/tests/oq-api.mjs` (API), `web/tests/e2e/oq/` (browser; generated by `tools/gen_oq_specs.py`).
- Baseline run and roll-up: `docs/validation/OQ_BASELINE_RUN_2026-12-28.md`. ID mapping: `docs/validation/TEST_ID_MAPPING.md`.

## Wave 2 status (Station 2C-4, 2026-12-30)
- Roll-up for AT-01..AT-34: `docs/validation/OQ_RUN_WAVE2_2C4_PENDING_WAVE.md` (status **PENDING_WAVE**; not a QA sign-off, `QA_SignOff` empty, DEC-49). Coverage map: `docs/architecture/AT_COVERAGE_MAP_WAVE2_2C4.csv`.
- AT-03, AT-04, AT-05: **PARTIAL** (2C-4). DB and API layers pass. AT-04 and AT-05 UI form tests pass (`web/tests/e2e/oq/08-ui-forms-wave1-wave2.spec.ts`, evidence `w1-OQ-W1-20261230-1805.json`). AT-03 UI is open: it needs a `Registered` sample (accession not yet run). Other `test.fixme` items in `02-testing-instruments-training.spec.ts` stay skipped.
- GAP-W1-UI-FORM-E2E: **PASS for its defined scope** (2C-4b). Covered by gated browser tests: registration (save and VALIDATION refusal), accept/reject to Registered, custody handover and acknowledgement, evidence upload with the list on the card (GAP-W1-EVIDENCE-LIST closed by migration 0026), and the AT-03 refusals and acceptance. Other Wave 1 steps remain in the gated API/DB tests (AT-01 to AT-32 roll-ups stay PARTIAL).
- Gated OQ runs: API 61 PASS, 0 FAIL (`tests/evidence/oq-latest/api-results.json`). Playwright 24 passed, 0 failed, 28 skipped (fixme skeletons and ungated-only).
- DB suites (live): RLS 25/25, Integrity + Wave 1 64/64, Wave 2 31/31, Station 2C 16/16, OQ DB checks 35 PASS, 0 FAIL, 9 SKIPPED (NOT_IN_DEMO / DEFERRED / no check defined). 2C-3 DB 4/4.
