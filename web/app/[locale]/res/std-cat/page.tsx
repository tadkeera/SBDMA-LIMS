// PG-RES-STD-CAT (M08, 3C-4). Reference standards catalog. INVENTORY_OFFICER and QA_OFFICER manage. Disable, never delete (DEC-09).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type RefStandard, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/std-cat");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canManage = hasRole(user, "INVENTORY_OFFICER") || hasRole(user, "QA_OFFICER");
  const r = await apiGet<RefStandard[]>("/api/v1/wf3/reference-standards");
  return (
    <Frame g={g}>
      <Section title={T(lang, "المواد القياسية المرجعية", "Reference standards")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الكتالوج. (${r.code})`, `Could not load the catalog. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "الفعالية", "Potency"), T(lang, "الدفعات", "Lots"), T(lang, "الرصيد", "Balance"), T(lang, "الحالة", "State"), canManage ? T(lang, "تعديل", "Edit") : ""]}
            rows={r.data.map((x) => [
              <code key="c" dir="ltr">{x.code}</code>, x.name, x.potency == null ? "—" : String(x.potency), String(x.lot_count), String(x.balance),
              x.is_active ? T(lang, "نشط", "Active") : T(lang, "معطّل", "Disabled"),
              canManage ? (
                <div key="e">
                  <ApiForm lang={lang} endpoint={`/api/v1/wf3/reference-standards/${x.id}`} method="PATCH" submitLabel={T(lang, "حفظ", "Save")} refreshOnSuccess
                    hidden={{ expected_version: x.version }}
                    fields={[{ name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true },
                             { name: "potency", label: T(lang, "الفعالية (F7 بانتظار المختبر) — الفراغ يمسح القيمة", "Potency (F7 pending lab) — blank clears the value"), type: "number", min: 0 }]} />
                  <ApiForm lang={lang} endpoint={`/api/v1/wf3/reference-standards/${x.id}/active`} submitLabel={T(lang, "تطبيق الحالة", "Apply state")} refreshOnSuccess
                    fields={[{ name: "active", label: T(lang, "الحالة", "State"), type: "select", required: true, options: [{ value: "true", label: T(lang, "نشط", "Active") }, { value: "false", label: T(lang, "تعطيل", "Disable") }] },
                             { name: "reason", label: T(lang, "السبب (عند التعطيل)", "Reason (when disabling)"), type: "text" }]} />
                </div>
              ) : null,
            ])}
            empty={T(lang, "لا توجد مواد قياسية مرجعية مسجلة بعد.", "No reference standards are registered yet.")} />
        )}
      </Section>
      {canManage && r.ok && (
        <Section title={T(lang, "إضافة مادة قياسية", "Add reference standard")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/reference-standards" submitLabel={T(lang, "إضافة", "Add")} refreshOnSuccess
            fields={[{ name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr" },
                     { name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true },
                     { name: "potency", label: T(lang, "الفعالية (اختياري)", "Potency (optional)"), type: "number", min: 0 }]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
