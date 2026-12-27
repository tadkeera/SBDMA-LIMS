# SBDMA-LIMS — Standards Applicability & Evidence Matrix (STD-01..43)

Date: 2026-12-27 (Phase 4 final). Source: Professional Software Development Standard V2.0, numbered bodies 01–43 (Annex D of MBS V1.1). Read in Phase 4 by headings and requirement lines (not every sentence); see Known limitations in the exit report. Owner confirmed the list (DEC-20, STD-42 included).

Status values: **Applicable**, **Partial** (applies with stated limit), **N/A-Justified** (justification given). No standard is left TBD.

| STD ID | Standard | Status | Justification / how applied | Evidence artifact |
|---|---|---|---|---|
| STD-01 | تحليل المشروع والتخطيط | Applicable | RTM, gap register, register CSV, roadmap phases | docs/REQUIREMENTS_TRACEABILITY.md; docs/MBS_V1.1_MASTER_REGISTER.csv |
| STD-02 | المعمارية البرمجية | Applicable | Modular monolith + adapter layer (MBS §9, §12) | docs/architecture/ADR.md; ARCHITECTURE.md |
| STD-03 | هيكلة الملفات والمجلدات | Applicable | Repo structure, tools/ and docs/ separated | repo tree (docs/architecture, tools, docs/stage-reports); lint not yet set up |
| STD-04 | فصل لوحات التحكم | Applicable | Separate panels per role family (Admin, Lab, Quality, Auditor) | PAGE_INVENTORY routes + RBAC tests |
| STD-05 | إدارة المستخدمين والأدوار والصلاحيات | Applicable | FR-045, BR-10/11, AT-13/33, RBAC baseline approved (DEC, Phase 4) | RBAC tests (Phase 8+) |
| STD-06 | الشركات والفروع Multi-Tenancy | Partial | Demo = one organization; site/department scoping only (FR-046, ADR-009). No SaaS multi-tenancy in scope. | ADR-009 |
| STD-07 | القوالب والتصاميم Theme Engine | Partial | Design tokens; separation of design from logic (Std 07 text). No multi-theme product in scope. | UI token file + tests |
| STD-08 | تصميم وتجربة المستخدم UI/UX | Applicable | NFR-08/09/10, RTL/LTR, control panel differs from public pages | UI tests (Phase 7/11) |
| STD-09 | العمليات الديناميكية AJAX | Applicable | Fetch/AJAX in panels with loading/error states | E2E tests |
| STD-10 | قواعد البيانات | Applicable | MBS §10, §13.1; constraints, RESTRICT, versioning | supabase/migrations 0001–0004; tests/db 13/13 PASS |
| STD-11 | الإعدادات المركزية | Applicable | System settings editable from admin UI (no code change) | config tests |
| STD-12 | أمن المعلومات | Applicable | NFR-04/05, MBS §11/§14; MFA per DEC-16; TOTP only on free plan (DEC-25) | security test report (Phase 13) |
| STD-13 | واجهات البرمجة API | Applicable | Versioned API routes; server-side checks (BR-10) | API tests; API documentation (Phase 13, not yet written) |
| STD-14 | الخدمات والتكاملات الخارجية | Partial | Integrations simulated in Demo via labelled mock adapters; no live instrument integration (MBS §14–15) | integration mock tests |
| STD-15 | الإشعارات والتواصل | Applicable | FR-042; in-app first; email only if configured | notification tests |
| STD-16 | السجلات والتدقيق | Applicable | FR-030, BR-12, AT-10/31; append-only audit (DEC-14) | audit tests |
| STD-17 | الأداء | Applicable | NFR-01 as target only (DEC-24); measured in Phase 13 | perf report |
| STD-18 | المهام المجدولة والخلفية | Applicable | Reminders, sync retry; backup export is manual (DEC-23) | job tests |
| STD-19 | اللغات والعملات والمناطق الزمنية | Partial | AR/EN and UTC with site timezone (BR-13). No currency: finance out of scope. | UI-04, time tests |
| STD-20 | الملفات والوسائط | Applicable | Raw data/CoA/documents with SHA-256; free-plan storage limit C-20 | storage tests |
| STD-21 | التقارير والإحصائيات | Applicable | FR-043/044; every panel shows source, period, update time | report tests |
| STD-22 | الأنظمة المالية والمدفوعات | N/A-Justified | No payments or billing; MBS §2.1 excludes finance/purchasing. Owner confirmation via DEC-20. | owner confirmation recorded |
| STD-23 | النسخ الاحتياطي واستعادة البيانات | Applicable | FR-047, NFR-12, AT-14; free plan has no automated backups (C-17); weekly local export (DEC-23) | restore test evidence (Phase 8+) |
| STD-24 | التثبيت والتشغيل والاستضافة | Applicable | Stage A Vercel/Supabase free; Stage B Docker (B10); no server-wide changes | Deployment guide (Phase 15, not yet written) |
| STD-25 | التحديثات والإصدارات | Applicable | Phase commits, tags, stage exit reports | git tags; changelog |
| STD-26 | توثيق المشروع | Applicable | MBS, RTM, runbooks, user guide | docs/ tree |
| STD-27 | الاختبارات وضمان الجودة | Applicable | Only executed tests reported; NOT EXECUTED otherwise | test reports with IDs (DEC-17) |
| STD-28 | معالجة الأخطاء والحالات الاستثنائية | Applicable | loading/empty/error/unauthorized/offline states per page | UI and API error tests |
| STD-29 | الخصوصية وإدارة دورة حياة البيانات | Applicable | Synthetic Demo data only (DEC-07, DEC-11); retention policy to be owner-approved | privacy checklist |
| STD-30 | قابلية التوسع والتطوير | Applicable | Modular monolith; migration path to Stage B | docs/architecture/PORTABILITY_MATRIX.md; AT-34 PoC NOT EXECUTED |
| STD-31 | الممارسات البرمجية الممنوعة | Applicable | No secrets in repo/logs; no fake test claims; no silent overrides | secret scan per phase; code review |
| STD-32 | حقوق التطوير والملكية | Applicable | Third-party licences tracked; SENAITE (GPL-2.0) used for concepts only (Phase 3) | docs/SENAITE_REFERENCE_ANALYSIS.md |
| STD-33 | آلية العمل والتنفيذ | Applicable | Irreversible or data-affecting decisions go to the owner first | decision log |
| STD-34 | شروط التسليم النهائي | Applicable | Delivery conditions (MBS §24) | final delivery report (Phase 15) |
| STD-35 | حوكمة وكلاء الذكاء الاصطناعي (التطوير) | Applicable | Agent scope limits, status labels (implemented/tested/not tested/failed) | stage exit reports |
| STD-36 | بوابات الجودة Quality Gates | Applicable | Gates A–E (MBS §13); no phase closed on code alone | stage exit reports |
| STD-37 | إدارة Git | Applicable | GitHub main, phase commits, no secrets, rollback points | git log; tags |
| STD-38 | المراقبة والرصد | Applicable | Vercel and Supabase logs; retention on free plans to be verified before Phase 13 and recorded as a limit | monitoring note (Phase 13) |
| STD-39 | Offline-First والمزامنة والتعارضات | Applicable | Minimal Demo scope (DEC-12): queue, idempotency, conflicts; prohibited operations listed (MBS §7) | offline tests AT-24..26 |
| STD-40 | حوكمة دمج الذكاء الاصطناعي | Applicable | AI Assistant (M18) advisory only; synthetic docs via replaceable adapter (DEC-11); permissions enforced on results | AI tests AT-18..21 |
| STD-41 | سلسلة توريد البرمجيات | Applicable | Lockfiles, dependency audit, third-party licence list | dependency report (Phase 13) |
| STD-42 | قواعد تطبيق المعايير | Applicable | Applied in this matrix; N/A only with justification; owner confirmed (DEC-20) | this matrix |
| STD-43 | تقرير إغلاق كل مرحلة | Applicable | Stage Exit Report template in use | docs/stage-reports/ |

Counts: {'Applicable': 38, 'Partial': 4, 'N/A-Justified': 1}. Total 43.

N/A is used once (STD-22, no finance scope). Partial items (06, 07, 14, 19) carry an explicit limit that must be shown in the Stage Exit Report.
