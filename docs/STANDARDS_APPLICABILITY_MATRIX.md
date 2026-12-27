# SBDMA-LIMS — Standards Applicability & Evidence Matrix (STD-01..43)

Date: 2026-12-27. Source: Professional Software Development Standard V2.0, body numbered 01–43 (MBS 15.13). The source intro says 41; this matrix uses 43 (C-01). Status is **PROPOSED** and needs owner confirmation (STD-42 requires it). `Evidence` is the artifact that will prove compliance; it is NOT EXECUTED yet.

| STD ID | Standard | Applicability (proposed) | Justification / how applied | Evidence artifact | Owner |
| --- | --- | --- | --- | --- | --- |
| STD-01 | تحليل المشروع والتخطيط | Applicable | This RTM, gap register, phase plan | docs/REQUIREMENTS_TRACEABILITY.md | Architecture / QA |
| STD-02 | المعمارية البرمجية | Applicable | Modular monolith + adapter layer (MBS 2.1) | docs/SYSTEM_ARCHITECTURE.md (Phase 5) | Architecture / QA |
| STD-03 | هيكلة الملفات والمجلدات | Applicable | Repo structure per prompt §16 | repo tree + lint rule | Architecture / QA |
| STD-04 | فصل لوحات التحكم | Applicable | Role-based panels: Admin, Lab, Analyst, QA, Auditor | PAGE_INVENTORY routes + RBAC tests | Architecture / QA |
| STD-05 | إدارة المستخدمين والأدوار والصلاحيات | Applicable | FR-045, BR-10/11, AT-13/33 | RBAC tests | Architecture / QA |
| STD-06 | نظام الشركات والفروع Multi-Tenancy | Partial | Demo = single organization; FR-046 sites/departments scoping; full multi-tenant not in MBS scope | ADR to record decision | Architecture / QA |
| STD-07 | نظام القوالب والتصاميم Theme Engine | Partial | Design tokens + RTL/LTR; no multi-theme product scope in MBS | UI tokens file + UI tests | Architecture / QA |
| STD-08 | معايير التصميم وتجربة المستخدم UI/UX | Applicable | NFR-08/09/10, FR screens | UI test suite | Architecture / QA |
| STD-09 | العمليات الديناميكية AJAX | Applicable | Server actions / fetch with loading & error states | E2E tests | Architecture / QA |
| STD-10 | قواعد البيانات Database Standards | Applicable | Migrations, constraints, RLS, indexes (MBS 13.1) | DB tests DB-01/02 | Architecture / QA |
| STD-11 | الإعدادات المركزية | Applicable | System settings page + env adapter | config tests | Architecture / QA |
| STD-12 | أمن المعلومات Security | Applicable | NFR-04/05, SEC tests | security test report | Architecture / QA |
| STD-13 | واجهات البرمجة API | Applicable | Versioned API routes, documented in API_DOCUMENTATION.md | API tests | Architecture / QA |
| STD-14 | الخدمات والتكاملات الخارجية | Partial | Integrations simulated in Demo only (MBS 15); no live instrument integration | integration mock tests | Architecture / QA |
| STD-15 | نظام الإشعارات والتواصل | Applicable | FR-042, WF Notifications | notification tests | Architecture / QA |
| STD-16 | نظام السجلات والتدقيق | Applicable | FR-030, BR-12, AT-10 | audit tests | Architecture / QA |
| STD-17 | الأداء وتحسين السرعة | Applicable | NFR-01/03; PERF-01/02 (targets are preliminary) | perf report | Architecture / QA |
| STD-18 | المهام المجدولة والخلفية | Applicable | Reminders, sync retry, backups, AI indexing | job tests | Architecture / QA |
| STD-19 | دعم اللغات والعملات والمناطق الزمنية | Applicable | AR/EN, UTC storage (BR-13); no currency scope unless FR requires | UI-04, time tests | Architecture / QA |
| STD-20 | إدارة المحتوى والملفات والوسائط | Applicable | Raw data/CoA/documents in Storage with SHA-256 (MBS 13.1) | storage tests | Architecture / QA |
| STD-21 | التقارير والإحصائيات | Applicable | FR-043/044, Reports pages | report tests | Architecture / QA |
| STD-22 | الأنظمة المالية والمدفوعات | N/A-Justified | No payments or billing in MBS scope; purchase requests are non-financial workflow only | Owner to confirm | Architecture / QA |
| STD-23 | النسخ الاحتياطي واستعادة البيانات | Applicable | FR-047, AT-14, NFR-12 | restore test evidence | Architecture / QA |
| STD-24 | التثبيت والتشغيل والاستضافة | Applicable | Vercel + Supabase (Stage A); Docker local (Stage B, B10) | DEPLOYMENT_GUIDE.md | Architecture / QA |
| STD-25 | التحديثات والإصدارات | Applicable | Semantic versions, CHANGELOG, change control (MBS 23) | release notes | Architecture / QA |
| STD-26 | توثيق المشروع | Applicable | docs/ set per prompt §19 | doc checklist | Architecture / QA |
| STD-27 | الاختبارات وضمان الجودة | Applicable | TEST_STRATEGY, TEST_CASES, TEST_EXECUTION_REPORT | test reports | Architecture / QA |
| STD-28 | معالجة الأخطاء والحالات الاستثنائية | Applicable | Error states per page, safe errors (MBS 28) | error-state tests | Architecture / QA |
| STD-29 | الخصوصية وإدارة دورة حياة البيانات | Applicable | NFR-15, retention rules (MBS 10.4) | privacy doc + SEC-03 | Architecture / QA |
| STD-30 | قابلية التوسع والتطوير المستقبلي | Applicable | NFR-03, adapter layer, Stage B portability | ARCH-01, AT-34 | Architecture / QA |
| STD-31 | الممارسات البرمجية الممنوعة | Applicable | No secrets in repo; no service key in browser; no RLS disabled | lint + secret scan | Architecture / QA |
| STD-32 | حقوق التطوير والملكية | Applicable | No copying of SENAITE/vendor code (license review, see REFERENCE docs in Phase 3) | license review record | Architecture / QA |
| STD-33 | آلية العمل والتنفيذ | Applicable | Phase gates, approval requests, execution log | PROJECT_EXECUTION_LOG.md | Architecture / QA |
| STD-34 | شروط التسليم النهائي | Applicable | MBS 24 checklist | final readiness report | Architecture / QA |
| STD-35 | حوكمة وكلاء الذكاء الاصطناعي | Applicable | Agent limits, human approvals (MBS 35) | execution log + approvals | Architecture / QA |
| STD-36 | بوابات الجودة Quality Gates | Applicable | Gate A–E (Section 22 of prompt) | Stage Exit Reports | Architecture / QA |
| STD-37 | إدارة Git والتغييرات | Applicable | Phase commits on main; no secrets; tags per phase | git log | Project Owner / QA |
| STD-38 | مراقبة النظام وقابلية الرصد | Applicable | OPS-02, logs/metrics without secrets | monitoring evidence | Project Owner / QA |
| STD-39 | Offline-First والمزامنة والتعارض | Applicable | Scope limited to matrix; sync queue, idempotency, conflicts (MBS 39) | AT-24/25/26 | Project Owner / QA |
| STD-40 | حوكمة دمج الذكاء الاصطناعي | Applicable | Provider replaceable; data policy; no authority (MBS 40) | AT-18..21 | Project Owner / QA |
| STD-41 | سلسلة توريد البرمجيات | Applicable | Lockfile, dependency audit, SBOM-lite | npm audit output | Project Owner / QA |
| STD-42 | قواعد تطبيق المعايير وتحديد نطاق الإلزام | Applicable | Governs this matrix itself; owner must confirm applicability decisions | owner approval record | Project Owner / QA |
| STD-43 | تقرير إغلاق كل مرحلة Stage Exit Report | Applicable | Template in Phase 2 gap register GAP-08; one report per phase | docs/stage-reports/*.md | Project Owner / QA |

Counts: Applicable=39, Partial=3, N/A-Justified=1
