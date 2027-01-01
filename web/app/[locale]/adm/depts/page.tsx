// PG-ADM-DEPTS (M24, Station 5C-3, DEC-98). Reads: /api/v1/wf5/departments. Update: PATCH /api/v1/wf5/departments/{id}.
// The department's current manager is carried in the form so an edit that leaves the manager alone does not clear it
// (wf_update_department sets manager_id from its argument on every call). Roles: the server decides (DEC-96).
import { AdmScreen, type Row } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
      route="/adm/depts"
      id="PG-ADM-DEPTS"
      writeRoles={["SUPER_ADMIN", "DEPT_MANAGER"]}
      reads={[{ key: "depts", ar: "الأقسام", en: "Departments", path: "/api/v1/wf5/departments" }]}
      notes={[
        { ar: "تحديث اسم القسم ومديره. كل تحديث يرسل نسخة القسم المعروفة (expected_version)؛ إذا تغيّرت النسخة على الخادم يُرفض التحديث برمز 409 VERSION_CONFLICT.", en: "Update a department's name and manager. Each update sends the version you saw (expected_version); if the server has a newer version the update is refused with 409 VERSION_CONFLICT." },
      ]}
    >
      {(ctx) => {
        const depts: Row[] = ctx.rows.depts ?? [];
        const ar = ctx.lang === "ar";
        return (
          <AdmForm
            spec={{
              id: "f-dept-update",
              lang: ctx.lang,
              heading: ar ? "تحديث قسم" : "Update a department",
              submit: ar ? "حفظ التحديث" : "Save update",
              endpoint: "/api/v1/wf5/departments",
              method: "PATCH",
              pathField: "department_id",
              note: ar ? "اختر القسم؛ تُملأ النسخة والمدير الحاليان تلقائياً." : "Choose the department; its current version and manager are filled in automatically.",
              fields: [
                {
                  name: "department_id",
                  label: ar ? "القسم" : "Department",
                  kind: "select",
                  options: depts.map((d) => ({
                    value: String(d.id),
                    label: `${String(d.code)} · ${String(d.name)}`,
                    extra: { expected_version: String(d.version), manager_user_id: d.manager_id ? String(d.manager_id) : "", name: String(d.name) },
                  })),
                },
                { name: "name", label: ar ? "اسم القسم" : "Department name", kind: "text" },
                { name: "manager_user_id", label: ar ? "معرّف المدير (فارغ = بلا مدير)" : "Manager user id (empty = no manager)", kind: "text", optional: true },
                { name: "expected_version", label: ar ? "النسخة المعروفة" : "Known version", kind: "number" },
                { name: "reason", label: ar ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
              ],
            }}
          />
        );
      }}
    </AdmScreen>
  );
}
