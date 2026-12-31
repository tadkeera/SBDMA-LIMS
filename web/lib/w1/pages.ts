// Wave 1 page registry: the 24 approved pages (PAGE_SPEC_MASTER_APPROVED_173.csv, modules CC, M01, M02, M16).
// `roles` is the page-level gate, taken from the approved "Roles allowed" column. Data access is still enforced by RLS
// and the write RPCs (wf_require_role). An empty roles list means "any signed-in user" (public pages are listed with public: true).
export type W1Page = {
  id: string;
  module: "CC" | "M01" | "M02" | "M03" | "M04" | "M05" | "M06" | "M07" | "M08" | "M10" | "M13" | "M16";
  route: string; // path after the locale segment
  ar: string;
  en: string;
  roles: string[] | "any";
  public?: boolean;
  nav?: boolean;
};

export const W1_PAGES: W1Page[] = [
  { id: "PG-AUTH-LOGIN", module: "CC", route: "/auth/login", ar: "تسجيل الدخول", en: "Login", roles: "any", public: true },
  { id: "PG-AUTH-RECOVERY", module: "CC", route: "/auth/recovery", ar: "استعادة كلمة المرور", en: "Password recovery", roles: "any", public: true },
  { id: "PG-USER-PROFILE", module: "CC", route: "/user/profile", ar: "الملف الشخصي", en: "User profile", roles: "any", nav: true },
  { id: "PG-AUTH-SESSIONS", module: "CC", route: "/auth/sessions", ar: "الجلسات والأجهزة", en: "Sessions and devices", roles: "any", nav: true },
  { id: "PG-AUTH-LANG", module: "CC", route: "/auth/lang", ar: "اللغة", en: "Language", roles: "any", public: true, nav: true },
  { id: "PG-DASH-EXEC", module: "M01", route: "/dash/exec", ar: "لوحة القيادة التنفيذية", en: "Executive dashboard", roles: ["LAB_DIRECTOR", "QA_OFFICER", "AUTH_APPROVER", "AUDITOR", "DEPT_MANAGER"], nav: true },
  { id: "PG-DASH-KPI", module: "M01", route: "/dash/kpi", ar: "مؤشرات الأداء", en: "KPI drill-down", roles: ["LAB_DIRECTOR", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-DASH-DEPT", module: "M01", route: "/dash/dept", ar: "أداء الأقسام", en: "Department performance", roles: ["LAB_DIRECTOR", "QA_OFFICER", "AUDITOR", "DEPT_MANAGER"], nav: true },
  { id: "PG-DASH-OOS", module: "M01", route: "/dash/oos", ar: "نظرة عامة على OOS", en: "OOS overview", roles: ["LAB_DIRECTOR", "QA_OFFICER", "AUTH_APPROVER", "AUDITOR", "DEPT_MANAGER", "TECH_REVIEWER"], nav: true },
  { id: "PG-DASH-WORKLOAD", module: "M01", route: "/dash/workload", ar: "الأعباء وزمن الإنجاز", en: "Workload and TAT", roles: ["LAB_DIRECTOR", "DEPT_MANAGER", "QA_OFFICER", "INSTRUMENT_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-SMP-REGISTER", module: "M02", route: "/smp/register", ar: "سجل العينات", en: "Sample register", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-SMP-REQ-LIST", module: "M02", route: "/smp/req-list", ar: "قائمة طلبات الفحص", en: "Request list", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "SUPER_ADMIN"], nav: true },
  { id: "PG-SMP-REQ-NEW", module: "M02", route: "/smp/req-new", ar: "طلب فحص جديد", en: "Create request", roles: ["RECEPTION_OFFICER"], nav: true },
  { id: "PG-SMP-INTAKE", module: "M02", route: "/smp/intake", ar: "استلام العينات", en: "Sample intake", roles: ["RECEPTION_OFFICER", "QA_OFFICER", "DEPT_MANAGER"], nav: true },
  { id: "PG-SMP-ACCESSION", module: "M02", route: "/smp/accession", ar: "القبول والتسجيل", en: "Accessioning", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER"], nav: true },
  { id: "PG-SMP-DETAIL", module: "M02", route: "/smp/detail", ar: "بطاقة العينة", en: "Sample details", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-SMP-TIMELINE", module: "M02", route: "/smp/timeline", ar: "الخط الزمني للعينة", en: "Sample timeline", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-SMP-MOVEMENT", module: "M02", route: "/smp/movement", ar: "حركة العينات", en: "Sample movement", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "ANALYST", "QA_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-SMP-LOCATIONS", module: "M02", route: "/smp/locations", ar: "مواقع التخزين", en: "Storage locations", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "SUPER_ADMIN", "QA_OFFICER", "INVENTORY_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-SMP-REJECT", module: "M02", route: "/smp/reject", ar: "الرفض والتعليق", en: "Rejection and hold", roles: ["RECEPTION_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-SMP-ALIQUOTS", module: "M02", route: "/smp/aliquots", ar: "العينات الفرعية", en: "Aliquots", roles: ["RECEPTION_OFFICER", "ANALYST", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-SMP-QR", module: "M02", route: "/smp/qr", ar: "ملصقات QR والباركود", en: "QR and barcode labels", roles: ["RECEPTION_OFFICER", "ANALYST", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-SMP-COC", module: "M16", route: "/smp/coc", ar: "سلسلة الحيازة", en: "Chain of custody", roles: ["RECEPTION_OFFICER", "ANALYST", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "SUPER_ADMIN"], nav: true },
  { id: "PG-RPT-CUSTODY", module: "M16", route: "/rpt/custody", ar: "تقرير سلسلة الحيازة", en: "Custody report", roles: ["AUDITOR", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "RECEPTION_OFFICER"], nav: true },
  // Wave 2, Station 2C-2 (M03 and M04). Roles are the page-level gate from "Roles allowed" in PAGE_SPEC_MASTER_APPROVED_173.csv.
  { id: "PG-PRD-CATALOG", module: "M03", route: "/prd/catalog", ar: "دليل المنتجات الدوائية", en: "Product catalogue", roles: ["DEPT_MANAGER", "QA_OFFICER", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "TECH_REVIEWER", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-PRD-DETAIL", module: "M03", route: "/prd/detail", ar: "بطاقة المنتج الدوائي", en: "Product details", roles: ["DEPT_MANAGER", "QA_OFFICER", "RECEPTION_OFFICER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-PRD-MANUF", module: "M03", route: "/prd/manuf", ar: "سجل المصنّعين", en: "Manufacturers", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"], nav: true },
  { id: "PG-PRD-IMPORT", module: "M03", route: "/prd/import", ar: "المستوردون والجهات الطالبة", en: "Importers and requesters", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-PRD-FORMS", module: "M03", route: "/prd/forms", ar: "الأشكال الصيدلانية", en: "Pharmaceutical forms", roles: ["QA_OFFICER", "DEPT_MANAGER", "SUPER_ADMIN", "RECEPTION_OFFICER", "TECH_REVIEWER", "AUDITOR"], nav: true },
  { id: "PG-PRD-BATCH", module: "M03", route: "/prd/batch", ar: "سجل التشغيلات", en: "Batches", roles: ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-PRD-TEST-MATRIX", module: "M03", route: "/prd/test-matrix", ar: "مصفوفة فحوصات المنتج", en: "Product-test matrix", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "RECEPTION_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-DEPT-DIR", module: "M04", route: "/dept/dir", ar: "دليل الأقسام المختبرية", en: "Department directory", roles: "any", nav: true },
  { id: "PG-DEPT-DASH", module: "M04", route: "/dept/dash", ar: "لوحة متابعة القسم", en: "Department dashboard", roles: ["DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "AUDITOR", "TECH_REVIEWER"], nav: true },
  { id: "PG-DEPT-QUEUE", module: "M04", route: "/dept/queue", ar: "طابور عمل القسم", en: "Department work queue", roles: ["DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-DEPT-CONFIG", module: "M04", route: "/dept/config", ar: "إعدادات القسم", en: "Department configuration", roles: ["DEPT_MANAGER", "SUPER_ADMIN", "QA_OFFICER", "AUDITOR"], nav: true },
  // Wave 2, Station 2C-3 (M05 test setup, M07 instruments, M13 training). Roles = union of approved "Roles allowed" (PAGE_SPEC_MASTER_APPROVED_173.csv).
  { id: "PG-TST-CATALOG", module: "M05", route: "/tst/catalog", ar: "كتالوج الاختبارات المختبرية", en: "Test catalogue", roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "ANALYST", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-TST-DETAIL", module: "M05", route: "/tst/detail", ar: "تفاصيل الاختبار وإعدادات النتيجة", en: "Test details", roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "ANALYST", "AUDITOR"] },
  { id: "PG-TST-PARAMS", module: "M05", route: "/tst/params", ar: "معاملات الاختبار وقوائم القيم", en: "Test parameters and lists", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "AUDITOR"] },
  { id: "PG-TST-METHODS", module: "M05", route: "/tst/methods", ar: "طرق التحليل المعتمدة", en: "Test methods", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "INSTRUMENT_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-TST-METHOD-VERSIONS", module: "M05", route: "/tst/method-versions", ar: "إصدارات طرق التحليل وسريانها", en: "Method versions", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "TRAINING_COORDINATOR", "AUDITOR"] },
  { id: "PG-TST-SOP", module: "M05", route: "/tst/sop", ar: "ربط إجراءات التشغيل القياسية", en: "SOP link", roles: ["QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "TRAINING_COORDINATOR", "AUDITOR"] },
  { id: "PG-TST-ASSIGN", module: "M05", route: "/tst/assign", ar: "إسناد الاختبارات للمحللين والأجهزة", en: "Test assignment", roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-TST-SCHEDULE", module: "M05", route: "/tst/schedule", ar: "جدولة الاختبارات وتوزيع الأحمال", en: "Scheduling", roles: ["DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "TECH_REVIEWER", "AUDITOR", "ANALYST"] },
  { id: "PG-TST-QUEUE", module: "M05", route: "/tst/queue", ar: "طابور إسناد ومتابعة الاختبارات", en: "Assignment queue", roles: ["DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-RES-INSTRUMENTS", module: "M07", route: "/res/instruments", ar: "سجل الأجهزة المختبرية", en: "Instrument register", roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "ANALYST", "TECH_REVIEWER"], nav: true },
  { id: "PG-RES-PROFILE", module: "M07", route: "/res/profile", ar: "ملف وتفاصيل الجهاز المختبري", en: "Instrument profile", roles: ["INSTRUMENT_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-RES-CAL-SCHED", module: "M07", route: "/res/cal-sched", ar: "جدول استحقاقات المعايرة", en: "Calibration schedule", roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-RES-CALIBRATION", module: "M07", route: "/res/calibration", ar: "سجل وشهادات المعايرة", en: "Calibration records and certificates", roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUDITOR"], nav: true },
  { id: "PG-RES-MAINT", module: "M07", route: "/res/maint", ar: "أوامر الصيانة والأعطال", en: "Maintenance and faults", roles: ["INSTRUMENT_OFFICER", "ANALYST", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-RES-QUAL", module: "M07", route: "/res/qual", ar: "حالة تأهيل الأجهزة", en: "Instrument qualification", roles: ["INSTRUMENT_OFFICER", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { id: "PG-RES-COLUMNS", module: "M07", route: "/res/columns", ar: "سجل أعمدة الكروماتوجرافيا", en: "Chromatography columns", roles: ["INSTRUMENT_OFFICER", "ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"], nav: true },
  { id: "PG-RES-COLUMN-USAGE", module: "M07", route: "/res/column-usage", ar: "سجل استخدام أعمدة الكروماتوجرافيا", en: "Column usage", roles: ["ANALYST", "INSTRUMENT_OFFICER", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-TRN-MATRIX", module: "M13", route: "/trn/matrix", ar: "مصفوفة التدريب والكفاءة", en: "Training matrix", roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-TRN-COURSES", module: "M13", route: "/trn/courses", ar: "دليل الدورات والبرامج التدريبية", en: "Training courses", roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "AUDITOR"], nav: true },
  { id: "PG-TRN-COMPETENCY", module: "M13", route: "/trn/competency", ar: "تقييم كفاءة المحللين", en: "Analyst competency", roles: ["TRAINING_COORDINATOR", "DEPT_MANAGER", "QA_OFFICER", "ANALYST", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-TRN-METHOD-AUTH", module: "M13", route: "/trn/method-auth", ar: "تخويل المحللين على طرق التحليل", en: "Method authorization", roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "AUDITOR"], nav: true },
  { id: "PG-TRN-INST-AUTH", module: "M13", route: "/trn/inst-auth", ar: "تخويل المحللين على الأجهزة المختبرية", en: "Instrument authorization", roles: ["TRAINING_COORDINATOR", "INSTRUMENT_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "AUDITOR"] },
  { id: "PG-TRN-EXPIRY", module: "M13", route: "/trn/expiry", ar: "تنبيهات انتهاء التدريب وإعادة الاعتماد", en: "Training expiry and recertification", roles: ["TRAINING_COORDINATOR", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  // Wave 3, Station 3C-1 (M06 specifications). Roles = approved "Roles allowed" (PAGE_SPEC_MASTER_APPROVED_173.csv). Route convention: no locale prefix.
  { id: "PG-TST-SPECS", module: "M06", route: "/tst/specs", ar: "قائمة المواصفات القياسية", en: "Specification list", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-TST-SPEC-VERSIONS", module: "M06", route: "/tst/spec-versions", ar: "إصدارات المواصفات واعتمادها", en: "Specification versions", roles: ["QA_OFFICER", "AUTH_APPROVER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-SPEC-LIB", module: "M06", route: "/spec/lib", ar: "مكتبة المواصفات الدوائية الموحّدة", en: "Specification library", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"], nav: true },
  { id: "PG-SPEC-EFFECTIVE", module: "M06", route: "/spec/effective", ar: "مراقبة تواريخ سريان المواصفات", en: "Effective dates", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-SPEC-LIMITS", module: "M06", route: "/spec/limits", ar: "حدود المواصفات والوحدات المرجعية", en: "Limits and units", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "AUDITOR", "ANALYST"] },
  { id: "PG-SPEC-COMPARE", module: "M06", route: "/spec/compare", ar: "مقارنة إصدارات المواصفات", en: "Version comparison", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"] },
  // Wave 3, Station 3C-3 (M10 lab execution), batch 1. Roles = approved "Roles allowed" (PAGE_SPEC_MASTER_APPROVED_173.csv).
  { id: "PG-LES-MY-WORK", module: "M10", route: "/les/my-work", ar: "مهامي اليومية", en: "My tasks", roles: ["ANALYST", "DEPT_MANAGER", "TECH_REVIEWER"], nav: true },
  { id: "PG-LES-ASSIGNED", module: "M10", route: "/les/assigned", ar: "العينات المسندة للمحلل", en: "Assigned samples", roles: ["ANALYST", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER"], nav: true },
  { id: "PG-LES-RUN", module: "M10", route: "/les/run", ar: "مساحة تنفيذ التشغيل المختبري", en: "Test run workspace", roles: ["ANALYST", "DEPT_MANAGER", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-LES-RESULTS", module: "M10", route: "/les/results", ar: "إدخال النتائج المختبرية", en: "Result entry", roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-LES-HISTORY", module: "M10", route: "/les/history", ar: "سجل وتاريخ الاختبارات", en: "Testing history", roles: ["ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-LES-STEPS", module: "M10", route: "/les/steps", ar: "خطوات التنفيذ المعيارية", en: "LES steps", roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-LES-ELN", module: "M10", route: "/les/eln", ar: "دفتر المختبر الإلكتروني", en: "ELN notebook", roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-LES-RAW", module: "M10", route: "/les/raw", ar: "رفع وإدارة البيانات الخام", en: "Raw data", roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER", "AUDITOR"] },
  { id: "PG-LES-QC", module: "M10", route: "/les/qc", ar: "إدخال ونتائج ضبط الجودة", en: "QC entry", roles: ["ANALYST", "TECH_REVIEWER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-LES-DEVIATION", module: "M10", route: "/les/deviation", ar: "رصد الانحرافات أثناء التنفيذ", en: "Deviation capture", roles: ["ANALYST", "TECH_REVIEWER", "DEPT_MANAGER", "QA_OFFICER", "AUDITOR"] },
  { id: "PG-QLT-QC", module: "M06", route: "/qlt/qc", ar: "إدخال ونتائج ضبط الجودة (لوحة QC)", en: "QC dashboard", roles: ["QA_OFFICER", "TECH_REVIEWER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-QLT-OOS", module: "M06", route: "/qlt/oos", ar: "سجل نتائج خارج المواصفة والاتجاه (OOS / OOT)", en: "OOS/OOT register", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "AUTH_APPROVER", "LAB_DIRECTOR", "AUDITOR", "ANALYST"] },
  { id: "PG-QLT-OOS-INV", module: "M06", route: "/qlt/oos-inv", ar: "ملف التحقيق في OOS (المرحلتان الأولى والثانية)", en: "OOS investigation", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"] },
  { id: "PG-QLT-ROOT", module: "M06", route: "/qlt/root", ar: "تحليل السبب الجذري (Root Cause Analysis)", en: "Root cause", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-QLT-ACTIONS", module: "M06", route: "/qlt/actions", ar: "إجراءات التحقيق والمتابعة (Investigation Actions)", en: "Investigation actions", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "AUDITOR"] },
  { id: "PG-QLT-DEV", module: "M06", route: "/qlt/dev", ar: "سجل وإدارة الانحرافات (Deviations)", en: "Deviations", roles: ["QA_OFFICER", "DEPT_MANAGER", "TECH_REVIEWER", "ANALYST", "RECEPTION_OFFICER", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-QLT-CAPA", module: "M06", route: "/qlt/capa", ar: "سجل الإجراءات التصحيحية والوقائية (CAPA)", en: "CAPA register", roles: ["QA_OFFICER", "DEPT_MANAGER", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "LAB_DIRECTOR", "AUDITOR"] },
  { id: "PG-QLT-CAPA-EFF", module: "M06", route: "/qlt/capa-eff", ar: "التحقق من فعالية CAPA (CAPA Effectiveness)", en: "CAPA effectiveness", roles: ["QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR"] },
  { id: "PG-QLT-QA-REVIEW", module: "M06", route: "/qlt/qa-review", ar: "مراجعة ضمان الجودة (QA Review)", en: "QA review", roles: ["QA_OFFICER", "LAB_DIRECTOR", "AUTH_APPROVER", "AUDITOR"] },
  { id: "PG-RES-REAGENT-CAT", module: "M08", route: "/res/reagent-cat", ar: "كتالوج الكواشف والمواد الكيميائية", en: "Reagent catalog", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-RES-REAGENT-LOTS", module: "M08", route: "/res/reagent-lots", ar: "دفعات الكواشف وصلاحيتها", en: "Reagent lots", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-STD-CAT", module: "M08", route: "/res/std-cat", ar: "كتالوج المواد القياسية المرجعية", en: "Reference standards", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR"], nav: true },
  { id: "PG-RES-STD-LOTS", module: "M08", route: "/res/std-lots", ar: "دفعات المواد القياسية وشهاداتها", en: "Standard lots and CoA", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-STOCK", module: "M08", route: "/res/stock", ar: "رصيد وحركة المخزون المخبري", en: "Inventory balance", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-RECEIPT", module: "M08", route: "/res/receipt", ar: "استلام وتوريد المخزون", en: "Receipt", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-ISSUE", module: "M08", route: "/res/issue", ar: "صرف واستهلاك الكواشف والمواد", en: "Issue and consumption", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-EXPIRY", module: "M08", route: "/res/expiry", ar: "تنبيهات انتهاء الصلاحية", en: "Expiry alerts", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "AUDITOR"], nav: true },
  { id: "PG-RES-SDS", module: "M08", route: "/res/sds", ar: "صحائف بيانات السلامة (SDS)", en: "Safety data sheets (SDS)", roles: ["INVENTORY_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "ANALYST", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR", "INSTRUMENT_OFFICER", "RECEPTION_OFFICER"], nav: true },
];

export const pageByRoute = (route: string) => W1_PAGES.find((p) => p.route === route);
