// Wave 1 page registry: the 24 approved pages (PAGE_SPEC_MASTER_APPROVED_173.csv, modules CC, M01, M02, M16).
// `roles` is the page-level gate, taken from the approved "Roles allowed" column. Data access is still enforced by RLS
// and the write RPCs (wf_require_role). An empty roles list means "any signed-in user" (public pages are listed with public: true).
export type W1Page = {
  id: string;
  module: "CC" | "M01" | "M02" | "M16";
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
];

export const pageByRoute = (route: string) => W1_PAGES.find((p) => p.route === route);
