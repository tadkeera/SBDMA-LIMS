/**
 * Navigation items. `perm` = permission code required (from my_permissions()).
 * `role` = role code required (from my_roles()). Server pages apply the same rule; RLS is the data-level control.
 */
/** `roles` = any of these role codes (Wave 2 pages with several approved roles). */
export type NavItem = { key: string; href: string; perm: string | null; role: string | null; roles?: string[]; label?: { ar: string; en: string } };

export const NAV: NavItem[] = [
  { key: "dashboard", href: "/dashboard", perm: null, role: null },
  { key: "samples", href: "/dashboard/samples", perm: "view", role: null },
  { key: "pages", href: "/dashboard/pages", perm: null, role: null },
  { key: "labReview", href: "/dashboard/lab-review", perm: null, role: null },
  { key: "rbac", href: "/dashboard/rbac", perm: null, role: "SUPER_ADMIN" },
  { key: "settings", href: "/dashboard/settings", perm: null, role: "SUPER_ADMIN" },
  // Wave 2 Station 2C-2 (M03 products, M04 departments). Each entry uses the page's approved role list (PAGE_SPEC_MASTER_APPROVED_173.csv).
  { key: "prdCatalog", href: "/prd/catalog", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "TECH_REVIEWER", "AUDITOR", "ANALYST"], label: { ar: "دليل المنتجات الدوائية", en: "Product catalogue" } },
  { key: "prdManuf", href: "/prd/manuf", perm: null, role: null, roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"], label: { ar: "سجل المصنّعين", en: "Manufacturers" } },
  { key: "prdImport", href: "/prd/import", perm: null, role: null, roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "المستوردون والجهات الطالبة", en: "Importers and requesters" } },
  { key: "prdForms", href: "/prd/forms", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "SUPER_ADMIN", "RECEPTION_OFFICER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "الأشكال الصيدلانية", en: "Pharmaceutical forms" } },
  { key: "prdBatch", href: "/prd/batch", perm: null, role: null, roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سجل التشغيلات", en: "Batches" } },
  { key: "prdMatrix", href: "/prd/test-matrix", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "RECEPTION_OFFICER", "AUDITOR"], label: { ar: "مصفوفة فحوصات المنتج", en: "Product-test matrix" } },
  { key: "deptDir", href: "/dept/dir", perm: null, role: null, label: { ar: "دليل الأقسام المختبرية", en: "Department directory" } },
  { key: "deptDash", href: "/dept/dash", perm: null, role: null, roles: ["DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "AUDITOR", "TECH_REVIEWER"], label: { ar: "لوحة متابعة القسم", en: "Department dashboard" } },
  { key: "deptQueue", href: "/dept/queue", perm: null, role: null, roles: ["DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "طابور عمل القسم", en: "Department work queue" } },
  { key: "deptConfig", href: "/dept/config", perm: null, role: null, roles: ["DEPT_MANAGER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "إعدادات القسم", en: "Department configuration" } },
  // Wave 2 Station 2C-3 (M05, M07, M13): role-aware entries; shown only when the user holds one of the approved roles.
  { key: "tstCatalog", href: "/tst/catalog", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "ANALYST", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "كتالوج الاختبارات المختبرية", en: "Test catalogue" } },
  { key: "tstMethods", href: "/tst/methods", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "INSTRUMENT_OFFICER", "AUDITOR"], label: { ar: "طرق التحليل المعتمدة", en: "Test methods" } },
  { key: "tstAssign", href: "/tst/assign", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "إسناد الاختبارات للمحللين والأجهزة", en: "Test assignment" } },
  { key: "tstQueue", href: "/tst/queue", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "طابور إسناد ومتابعة الاختبارات", en: "Assignment queue" } },
  { key: "resInstruments", href: "/res/instruments", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "ANALYST", "TECH_REVIEWER"], label: { ar: "سجل الأجهزة المختبرية", en: "Instrument register" } },
  { key: "resCalSched", href: "/res/cal-sched", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "جدول استحقاقات المعايرة", en: "Calibration schedule" } },
  { key: "resCalibration", href: "/res/calibration", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "سجل وشهادات المعايرة", en: "Calibration records and certificates" } },
  { key: "resColumns", href: "/res/columns", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], label: { ar: "سجل أعمدة الكروماتوجرافيا", en: "Chromatography columns" } },
  { key: "trnMatrix", href: "/trn/matrix", perm: null, role: null, roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "مصفوفة التدريب والكفاءة", en: "Training matrix" } },
  { key: "trnCourses", href: "/trn/courses", perm: null, role: null, roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "AUDITOR"], label: { ar: "دليل الدورات والبرامج التدريبية", en: "Training courses" } },
  { key: "trnMethodAuth", href: "/trn/method-auth", perm: null, role: null, roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "AUDITOR"], label: { ar: "تخويل المحللين على طرق التحليل", en: "Method authorization" } },
  // Wave 3, Station 3C-1 (M06): shown only to the approved roles.
  { key: "tstSpecs", href: "/tst/specs", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "قائمة المواصفات القياسية", en: "Specification list" } },
  { key: "specLib", href: "/spec/lib", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "مكتبة المواصفات الدوائية الموحّدة", en: "Specification library" } },
  { key: "specEffective", href: "/spec/effective", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "مراقبة تواريخ سريان المواصفات", en: "Effective dates" } },
  { key: "lesMyWork", href: "/les/my-work", perm: null, role: null, roles: ["ANALYST", "DEPT_MANAGER", "TECH_REVIEWER"], label: { ar: "مهامي اليومية", en: "My tasks" } },
  { key: "lesAssigned", href: "/les/assigned", perm: null, role: null, roles: ["ANALYST", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER"], label: { ar: "العينات المسندة للمحلل", en: "Assigned samples" } },
  { key: "lesHistory", href: "/les/history", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سجل وتاريخ الاختبارات", en: "Testing history" } },
  { key: "lesSteps", href: "/les/steps", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"], label: { ar: "خطوات التنفيذ", en: "LES steps" } },
  { key: "lesEln", href: "/les/eln", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "دفتر المختبر", en: "ELN notebook" } },
  { key: "lesRaw", href: "/les/raw", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "AUDITOR"], label: { ar: "البيانات الخام", en: "Raw data" } },
  { key: "lesQc", href: "/les/qc", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"], label: { ar: "ضبط الجودة", en: "QC entry" } },
  { key: "lesDeviation", href: "/les/deviation", perm: null, role: null, roles: ["ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], label: { ar: "رصد الانحرافات", en: "Deviations" } },
  { key: "qltQc", href: "/qlt/qc", perm: null, role: null, roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "إدخال ونتائج ضبط الجودة (لوحة QC)", en: "QC dashboard" } },
  { key: "qltOos", href: "/qlt/oos", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "سجل نتائج خارج المواصفة والاتجاه (OOS / OOT)", en: "OOS/OOT register" } },
  { key: "qltOosInv", href: "/qlt/oos-inv", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"], label: { ar: "ملف التحقيق في OOS (المرحلتان الأولى والثانية)", en: "OOS investigation" } },
  { key: "qltRoot", href: "/qlt/root", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تحليل السبب الجذري (Root Cause Analysis)", en: "Root cause" } },
  { key: "qltActions", href: "/qlt/actions", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "AUDITOR"], label: { ar: "إجراءات التحقيق والمتابعة (Investigation Actions)", en: "Investigation actions" } },
  { key: "qltDev", href: "/qlt/dev", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سجل وإدارة الانحرافات (Deviations)", en: "Deviations" } },
  { key: "qltCapa", href: "/qlt/capa", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سجل الإجراءات التصحيحية والوقائية (CAPA)", en: "CAPA register" } },
  { key: "qltCapaEff", href: "/qlt/capa-eff", perm: null, role: null, roles: ["QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "التحقق من فعالية CAPA (CAPA Effectiveness)", en: "CAPA effectiveness" } },
  { key: "qltQaReview", href: "/qlt/qa-review", perm: null, role: null, roles: ["QA_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"], label: { ar: "مراجعة ضمان الجودة (QA Review)", en: "QA review" } },
  { key: "coaBuilder", href: "/coa/builder", perm: null, role: null, roles: ["AUTH_APPROVER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "إصدار شهادة التحليل (CoA)", en: "CoA builder and issue" } },
  { key: "coaVersions", href: "/coa/versions", perm: null, role: null, roles: ["AUTH_APPROVER", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR", "RECEPTION_OFFICER"], label: { ar: "سجل شهادات التحليل", en: "CoA versions" } },
  { key: "coaRevoke", href: "/coa/revoke", perm: null, role: null, roles: ["AUTH_APPROVER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "إبطال الشهادات", en: "CoA revocation" } },
  { key: "rptIntake", href: "/rpt/intake", perm: null, role: null, roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير استقبال وتسجيل العينات", en: "Report: Sample Intake" } },
  { key: "rptStatus", href: "/rpt/status", perm: null, role: null, roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير حالات العينات ومتابعة التقدم", en: "Report: Sample Status" } },
  { key: "rptTat", href: "/rpt/tat", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير أزمنة الإنجاز والالتزام بـ SLA", en: "Report: TAT" } },
  { key: "rptOos", href: "/rpt/oos", perm: null, role: null, roles: ["QA_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR", "DEPT_MANAGER"], label: { ar: "تقرير حالات OOS/OOT والانحرافات وCAPA", en: "Report: OOS/OOT" } },
  { key: "rptQc", href: "/rpt/qc", perm: null, role: null, roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير ضبط الجودة", en: "Report: QC" } },
  { key: "rptProd", href: "/rpt/productivity", perm: null, role: null, roles: ["LAB_DIRECTOR", "QA_OFFICER", "AUDITOR"], label: { ar: "تقرير إنتاجية المحللين", en: "Report: Analyst Productivity" } },
  { key: "rptInstr", href: "/rpt/instr", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير استغلال ومعايرة الأجهزة", en: "Report: Instrument Utilization" } },
  { key: "rptReagent", href: "/rpt/reagent", perm: null, role: null, roles: ["INVENTORY_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير استهلاك وصلاحية الكواشف والمواد", en: "Report: Reagent Consumption" } },
  { key: "rptStab", href: "/rpt/stability", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير ملخص برامج الثباتية", en: "Report: Stability" } },
  { key: "rptCoa", href: "/rpt/coa", perm: null, role: null, roles: ["AUTH_APPROVER", "QA_OFFICER", "RECEPTION_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سجل وتقرير شهادات التحليل الصادرة", en: "Report: CoA" } },
  { key: "revInbox", href: "/rev/inbox", perm: null, role: null, roles: ["TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "DEPT_MANAGER"], label: { ar: "صندوق المراجعة", en: "Review inbox" } },
  { key: "resReagentCat", href: "/res/reagent-cat", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "كتالوج الكواشف", en: "Reagent catalog" } },
  { key: "resReagentLots", href: "/res/reagent-lots", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "دفعات الكواشف", en: "Reagent lots" } },
  { key: "resStdCat", href: "/res/std-cat", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "المواد القياسية المرجعية", en: "Reference standards" } },
  { key: "resStdLots", href: "/res/std-lots", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "دفعات المواد القياسية والشهادات", en: "Standard lots and CoA" } },
  { key: "stbProtocols", href: "/stb/protocols", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "AUTH_APPROVER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "بروتوكولات الثباتية", en: "Stability protocols" } },
  { key: "stbStudies", href: "/stb/studies", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "دراسات الثباتية", en: "Studies" } },
  { key: "stbBatches", href: "/stb/batches", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "RECEPTION_OFFICER", "TECH_REVIEWER", "AUDITOR", "ANALYST"], label: { ar: "تشغيلات الثباتية", en: "Stability batches" } },
  { key: "stbChambers", href: "/stb/chambers", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "AUDITOR"], label: { ar: "الحاضنات والشروط", en: "Chambers and conditions" } },
  { key: "stbTimepoints", href: "/stb/timepoints", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "RECEPTION_OFFICER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "نقاط السحب", en: "Timepoints" } },
  { key: "stbSchedule", href: "/stb/schedule", perm: null, role: null, roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "جدول الفحوصات المخططة", en: "Scheduled tests" } },
  { key: "stbResults", href: "/stb/results", perm: null, role: null, roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "نتائج الثباتية", en: "Stability results" } },
  { key: "stbTrends", href: "/stb/trends", perm: null, role: null, roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "اتجاهات الثباتية (مؤقت)", en: "Trends (provisional)" } },
  { key: "stbReports", href: "/stb/reports", perm: null, role: null, roles: ["QA_OFFICER", "AUTH_APPROVER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقارير الثباتية (مؤقت)", en: "Stability reports (provisional)" } },
  { key: "resStock", href: "/res/stock", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "رصيد المخزون", en: "Inventory balance" } },
  { key: "resReceipt", href: "/res/receipt", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "الاستلام", en: "Receipt" } },
  { key: "resIssue", href: "/res/issue", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "الصرف والاستهلاك", en: "Issue and consumption" } },
  { key: "resExpiry", href: "/res/expiry", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "تنبيهات الانتهاء", en: "Expiry alerts" } },
  { key: "resSds", href: "/res/sds", perm: null, role: null, roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR", "INSTRUMENT_OFFICER", "RECEPTION_OFFICER"], label: { ar: "صحائف السلامة (SDS)", en: "Safety data sheets" } },
  // Station 5C-2 (DEC-97): M22 documents and M23 workflow and inbox. Roles mirror lib/w1/pages.ts (the 0045 role checks).
  { key: "docControl", href: "/doc/control", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "مركز ضبط الوثائق", en: "Document control" } },
  { key: "docLibrary", href: "/doc/library", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "مكتبة الوثائق", en: "Document library" } },
  { key: "docReview", href: "/doc/review", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "مراجعة الوثائق", en: "Document review" } },
  { key: "docTraining", href: "/doc/training", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "تكليفات التدريب على الوثائق", en: "Document training" } },
  { key: "admWorkflow", href: "/adm/workflow", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "تهيئة مسارات العمل", en: "Workflow configuration" } },
  { key: "notifInbox", href: "/notif/inbox", perm: null, role: null, label: { ar: "صندوق الإشعارات", en: "Notifications inbox" } },
  // Wave 6, Station 6C-1 (M17, M18, M19): the 12 approved screens. Roles match the page registry and the 6B API.
  { key: "regSources", href: "/reg/sources", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], label: { ar: "مصادر الدساتير والمراجع التنظيمية", en: "Standard sources" } },
  { key: "regEditions", href: "/reg/editions", perm: null, role: null, roles: ["QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "TECH_REVIEWER", "AUDITOR"], label: { ar: "سجل إصدارات الدساتير", en: "Edition register" } },
  { key: "regRefs", href: "/reg/refs", perm: null, role: null, roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "AUDITOR", "ANALYST"], label: { ar: "الوثائق والأفرع المرجعية", en: "Reference documents" } },
  { key: "regLicense", href: "/reg/license", perm: null, role: null, roles: ["QA_OFFICER", "SUPER_ADMIN", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "بيانات الترخيص وضوابط الوصول", en: "License and access metadata" } },
  { key: "resUsage", href: "/res/usage", perm: null, role: null, roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "AUDITOR"], label: { ar: "استغلال الأجهزة والموارد", en: "Instrument usage and resources" } },
  { key: "aiChat", href: "/ai/chat", perm: null, role: null, roles: ["ANALYST", "AUDITOR", "AUTH_APPROVER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "LAB_DIRECTOR", "QA_OFFICER", "RECEPTION_OFFICER", "SUPER_ADMIN", "TECH_REVIEWER", "TRAINING_COORDINATOR"], label: { ar: "محادثة المساعد المعرفي", en: "AI chat and ask" } },
  { key: "aiSearch", href: "/ai/search", perm: null, role: null, roles: ["ANALYST", "AUDITOR", "AUTH_APPROVER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "LAB_DIRECTOR", "QA_OFFICER", "RECEPTION_OFFICER", "SUPER_ADMIN", "TECH_REVIEWER", "TRAINING_COORDINATOR"], label: { ar: "نتائج البحث الدلالي", en: "AI search results" } },
  { key: "aiSources", href: "/ai/sources", perm: null, role: null, roles: ["ANALYST", "AUDITOR", "AUTH_APPROVER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "LAB_DIRECTOR", "QA_OFFICER", "RECEPTION_OFFICER", "SUPER_ADMIN", "TECH_REVIEWER", "TRAINING_COORDINATOR"], label: { ar: "عارض المصادر وفهرسة المعرفة", en: "AI source viewer" } },
  { key: "aiPdf", href: "/ai/pdf", perm: null, role: null, roles: ["QA_OFFICER", "RECEPTION_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER"], label: { ar: "استخلاص PDF المساعد (مسودة)", en: "AI PDF extraction (draft)" } },
  { key: "aiOos", href: "/ai/oos", perm: null, role: null, roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "AUTH_APPROVER", "LAB_DIRECTOR"], label: { ar: "ملخص OOS الاسترشادي", en: "AI OOS summary" } },
  { key: "aiInsights", href: "/ai/insights", perm: null, role: null, roles: ["LAB_DIRECTOR", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "الرؤى الإدارية الاسترشادية", en: "AI management insights" } },
  { key: "aiFeedback", href: "/ai/feedback", perm: null, role: null, roles: ["ANALYST", "AUDITOR", "AUTH_APPROVER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "LAB_DIRECTOR", "QA_OFFICER", "RECEPTION_OFFICER", "SUPER_ADMIN", "TECH_REVIEWER", "TRAINING_COORDINATOR"], label: { ar: "التقييم وسجل انتهاكات السياسة", en: "AI feedback and policy events" } },
  // Wave 6, Station 6C-2 (M20): the 8 offline screens. Roles mirror lib/w1/pages.ts (the 6B API guards).
  { key: "offStatus", href: "/off/status", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "حالة الاتصال والأجهزة المتزامنة (Offline Status)", en: "Offline status" } },
  { key: "offCache", href: "/off/cache", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER"], label: { ar: "طابور العمل المخزّن محلياً (Cached Work Queue)", en: "Cached work queue" } },
  { key: "offDrafts", href: "/off/drafts", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER"], label: { ar: "المسودات المحلية غير المتزامنة (Local Drafts)", en: "Local drafts" } },
  { key: "offQueue", href: "/off/queue", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "طابور المزامنة الصادرة (Sync Queue)", en: "Sync queue" } },
  { key: "offConflicts", href: "/off/conflicts", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], label: { ar: "معالجة تعارضات المزامنة (Conflict Resolution)", en: "Conflict resolution" } },
  { key: "offFailed", href: "/off/failed", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "عمليات المزامنة الفاشلة (Failed Sync)", en: "Failed sync" } },
  { key: "offHistory", href: "/off/history", perm: null, role: null, roles: ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "سجل وتدقيق المزامنة (Sync History)", en: "Sync history" } },
  { key: "offPolicy", href: "/off/policy", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "سياسات البيانات والأجهزة دون اتصال (Device Data Policy)", en: "Device data policy" } },
  // Station 6C-3 (DEC-108): M21 validation screens (SIMULATED-6C3).
  { key: "valProject", href: "/val/project", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "مشاريع التحقق الحاسوبي للنظام (Validation Project)", en: "Validation Project" } },
  { key: "valUrs", href: "/val/urs", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "متطلبات المستخدم التنظيمية (URS)", en: "URS" } },
  { key: "valFs", href: "/val/fs", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "المواصفات الوظيفية للتحقق (FS)", en: "FS" } },
  { key: "valDs", href: "/val/ds", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "مواصفات التصميم التقني للتحقق (DS)", en: "DS" } },
  { key: "valRisk", href: "/val/risk", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "سجل تقييم مخاطر التحقق (Risk Register - GAMP 5)", en: "Risk Register" } },
  { key: "valTrace", href: "/val/trace", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "مصفوفة التتبع الشاملة للتحقق (Traceability Matrix)", en: "Traceability Matrix" } },
  { key: "valProtocols", href: "/val/protocols", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], label: { ar: "بروتوكولات اختبارات التحقق (Test Protocols)", en: "Test Protocols" } },
  { key: "valIq", href: "/val/iq", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], label: { ar: "تنفيذ تأهيل التركيب والبيئة (IQ Execution)", en: "IQ" } },
  { key: "valOq", href: "/val/oq", perm: null, role: null, roles: ["QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تنفيذ التأهيل التشغيلي للنظام (OQ Execution)", en: "OQ" } },
  { key: "valPq", href: "/val/pq", perm: null, role: null, roles: ["QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "AUDITOR"], label: { ar: "تنفيذ تأهيل الأداء في بيئة المختبر (PQ Execution)", en: "PQ" } },
  { key: "valEvidence", href: "/val/evidence", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "مستودع أدلة التحقق الموثّقة (Evidence Repository)", en: "Evidence Repository" } },
  { key: "valChange", href: "/val/change", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"], label: { ar: "إدارة التغيير المنضبطة (Change Control)", en: "Change Control" } },
  { key: "valSummary", href: "/val/summary", perm: null, role: null, roles: ["SUPER_ADMIN", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], label: { ar: "تقرير ملخص التحقق وقرار الإطلاق (Validation Summary Report - VSR)", en: "Validation Summary" } },
];

/**
 * Locale-prefixed href for a nav item. Nav entries are stored locale-relative (e.g. "/dashboard/samples");
 * this always returns "/{lang}/...". Old unprefixed /dashboard/... URLs are redirected by proxy.ts, never linked.
 */
export function localizedHref(lang: "ar" | "en", href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) throw new Error("nav href must be a relative path");
  return `/${lang}${href}`;
}

export function canSee(item: { perm: string | null; role: string | null; roles?: string[] }, user: { roles: string[]; permissions: string[] }): boolean {
  if (item.role && !user.roles.includes(item.role)) return false;
  if (item.roles && !item.roles.some((r) => user.roles.includes(r))) return false;
  if (item.perm && !user.permissions.includes(item.perm)) return false;
  return true;
}
