import { guard, T } from "@/lib/w1/core";
import { Frame, ErrorState, Empty, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-DEPT-CONFIG (M04). Only name and manager may change (PATCH /api/v1/departments/{id}). code and site are read-only.
// Reason and current version are required (409 on conflict). TAT, capacity and alert settings do not exist in the schema (GAP-2C2-DEPT-CONFIG-FIELDS).
// The manager is entered as a user id until a user picker exists (GAP-2C2-DEPT-MANAGER-PICKER).
export default async function DeptConfigPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/dept/config");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/departments");
  if (!r.ok) return <Frame g={g}><ErrorState text={T(lang, `تعذر تحميل إعدادات القسم (${r.code}).`, `Could not load department settings (${r.code}).`)} /></Frame>;
  const list = rowsOf(r);
  const d = list.find((x) => x.id === sp.id) ?? list[0];
  if (!d) return <Frame g={g}><Empty text={T(lang, "لا يوجد قسم ضمن نطاق تفويضك.", "No department is within your delegated scope.")} /></Frame>;
  const canEdit = !!user?.roles.some((x) => ["DEPT_MANAGER", "SUPER_ADMIN"].includes(x));
  return (
    <Frame g={g}>
      <Section title={T(lang, "بيانات القسم (للقراءة)", "Department data (read-only)")}>
        <p><code dir="ltr">{String(d.code)}</code> · {T(lang, "الموقع", "Site")}: <code dir="ltr">{String(d.site_id ?? "—")}</code></p>
      </Section>
      {canEdit ? (
        <Section title={T(lang, "تعديل الاسم والمدير", "Edit name and manager")}>
          <ApiForm lang={lang} method="PATCH" endpoint={`/api/v1/departments/${String(d.id)}`} submitLabel={T(lang, "حفظ الإعدادات", "Save settings")}
            hidden={{ expected_version: Number(d.version) }}
            fields={[
              { name: "name", label: T(lang, "اسم القسم", "Department name"), type: "text", required: true, defaultValue: String(d.name) },
              { name: "manager_user_id", label: T(lang, "معرّف مدير القسم (UUID)", "Manager user ID (UUID)"), type: "text", required: true, dir: "ltr", defaultValue: String(d.manager_id ?? ""), hint: T(lang, "معرّف المستخدم في النظام", "The user's ID in the system") },
              { name: "reason", label: T(lang, "سبب التعديل (5 أحرف على الأقل)", "Reason for the change (at least 5 characters)"), type: "textarea", required: true, minLength: 5 },
            ]} />
        </Section>
      ) : (
        <p className="small muted">{T(lang, "عرض فقط لدورك.", "Read-only for your role.")}</p>
      )}
      <p className="small muted">{T(lang, "إعدادات TAT والسعة وعتبات التنبيه غير متاحة بعد (GAP-2C2-DEPT-CONFIG-FIELDS).", "TAT, capacity and alert settings are not available yet (GAP-2C2-DEPT-CONFIG-FIELDS).")}</p>
    </Frame>
  );
}
