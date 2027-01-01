import ValScreen, { API, R, ID_COL, PROJECT_STATUS_OPTS } from "@/components/w6/ValScreen";

// PG-VAL-PROJECT (M21, Station 6C-3, DEC-108). Reads /api/v1/wf6/validation/projects. Create or update: QA_OFFICER, SUPER_ADMIN.
export default function ValProjectPage() {
  return (
    <ValScreen
      config={{
        route: "/val/project",
        lists: [
          {
            title: { ar: "مشاريع التحقق الحاسوبي", en: "Validation projects" },
            endpoint: `${API}/projects`,
            empty: { ar: "لا توجد مشاريع تحقق حاسوبي مسجلة بعد.", en: "No validation projects are registered yet." },
            cols: [
              { key: "system_name", label: { ar: "النظام", en: "System" } },
              { key: "scope", label: { ar: "النطاق", en: "Scope" } },
              { key: "environment", label: { ar: "البيئة", en: "Environment" }, ltr: true },
              { key: "owner_id", label: { ar: "المالك", en: "Owner" }, ltr: true },
              { key: "status", label: { ar: "الحالة", en: "Status" }, ltr: true },
              { key: "created_at", label: { ar: "أُنشئ", en: "Created" }, ltr: true },
              ID_COL,
            ],
          },
        ],
        writes: [
          {
            title: { ar: "إنشاء أو تحديث مشروع تحقق", en: "Create or update a validation project" },
            endpoint: `${API}/projects`,
            roles: R.projectSave,
            submit: { ar: "حفظ المشروع", en: "Save project" },
            note: { ar: "يُطلب تعيين المالك والبيئة صراحةً.", en: "The owner and the environment must be set explicitly." },
            fields: [
              { name: "id", label: { ar: "معرّف المشروع للتحديث (اختياري)", en: "Project ID to update (optional)" }, dir: "ltr" },
              { name: "system_name", label: { ar: "اسم النظام", en: "System name" }, required: true },
              { name: "scope", label: { ar: "النطاق", en: "Scope" }, required: true },
              { name: "environment", label: { ar: "البيئة", en: "Environment" }, required: true, dir: "ltr" },
              { name: "owner_id", label: { ar: "معرّف المالك (UUID)", en: "Owner ID (UUID)" }, required: true, dir: "ltr" },
              { name: "status", label: { ar: "الحالة (اختياري)", en: "Status (optional)" }, type: "select", options: PROJECT_STATUS_OPTS },
            ],
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-01",
            ar: "إغلاق المشروع (Validated أو Archived) بفحص بوابات AT-27 وAT-29 غير مخدوم: لا يوجد مسار إغلاق مستقل، والحالة قائمة مفتوحة في الحفظ دون فحص البوابات.",
            en: "Closing a project (Validated or Archived) with the AT-27 and AT-29 gate checks is not served: there is no separate close route, and the status list on save does not run the gate checks.",
          },
        ],
      }}
    />
  );
}
