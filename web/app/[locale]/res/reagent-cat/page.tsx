// PG-RES-REAGENT-CAT (M08, 3C-4). Reagent catalog. INVENTORY_OFFICER manages (derived role, DEC-36). Disable, never delete (DEC-09).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short } from "@/lib/w1/les";
import { type Reagent, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/reagent-cat");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const r = await apiGet<Reagent[]>("/api/v1/wf3/reagents");
  return (
    <Frame g={g}>
      <Section title={T(lang, "كتالوج الكواشف", "Reagent catalog")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الكتالوج. (${r.code})`, `Could not load the catalog. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "الدفعات", "Lots"), T(lang, "الرصيد", "Balance"), T(lang, "الحالة", "State"), isInv ? T(lang, "تعديل", "Edit") : ""]}
            rows={r.data.map((x) => [
              <code key="c" dir="ltr">{x.code}</code>, x.name, String(x.lot_count), String(x.balance),
              x.is_active ? T(lang, "نشط", "Active") : T(lang, "معطّل", "Disabled"),
              isInv ? (
                <div key="e">
                  <ApiForm lang={lang} endpoint={`/api/v1/wf3/reagents/${x.id}`} method="PATCH" submitLabel={T(lang, "حفظ الاسم", "Save name")} refreshOnSuccess
                    hidden={{ expected_version: x.version }} fields={[{ name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true }]} />
                  <ApiForm lang={lang} endpoint={`/api/v1/wf3/reagents/${x.id}/active`} submitLabel={T(lang, "تطبيق الحالة", "Apply state")} refreshOnSuccess
                    fields={[{ name: "active", label: T(lang, "الحالة", "State"), type: "select", required: true, options: [{ value: "true", label: T(lang, "نشط", "Active") }, { value: "false", label: T(lang, "تعطيل", "Disable") }] },
                             { name: "reason", label: T(lang, "السبب (عند التعطيل)", "Reason (when disabling)"), type: "text" }]} />
                </div>
              ) : null,
            ])}
            empty={T(lang, "لا توجد كواشف مسجلة في الكتالوج بعد.", "No reagents are registered in the catalog yet.")} />
        )}
      </Section>
      {isInv && r.ok && (
        <Section title={T(lang, "إضافة كاشف", "Add reagent")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/reagents" submitLabel={T(lang, "إضافة", "Add")} refreshOnSuccess
            fields={[{ name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr" },
                     { name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true }]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
