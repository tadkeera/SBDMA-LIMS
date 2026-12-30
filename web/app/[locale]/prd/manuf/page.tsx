import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-PRD-MANUF (M03). Hidden from ANALYST by the page roles (BR-15). Create through POST /api/v1/manufacturers.
export default async function ManufPage() {
  const g = await guard("/prd/manuf");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/manufacturers");
  const canWrite = !!user?.roles.some((x) => ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER"].includes(x));
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل المصنّعين (${r.code}).`, `Could not load manufacturers (${r.code}).`)} /> : (
        <Table head={[T(lang, "الاسم", "Name"), T(lang, "رمز الدولة", "Country"), T(lang, "العنوان", "Address")]}
          rows={rowsOf(r).map((m) => [String(m.name), String(m.country_code ?? "—"), String(m.address ?? "—")])}
          empty={T(lang, "لا يوجد مصنّعون مسجلون.", "No manufacturers are registered.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "إضافة مصنّع", "Add a manufacturer")}>
          <ApiForm lang={lang} endpoint="/api/v1/manufacturers" submitLabel={T(lang, "حفظ المصنّع", "Save manufacturer")}
            fields={[
              { name: "name", label: T(lang, "اسم المصنّع", "Manufacturer name"), type: "text", required: true },
              { name: "country_code", label: T(lang, "رمز الدولة (ISO، حرفان)", "Country code (ISO, 2 letters)"), type: "text", required: true, dir: "ltr" },
              { name: "address", label: T(lang, "العنوان", "Address"), type: "text" },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "تعديل المصنّع وتعطيله غير متاحين بعد (GAP-2C2-MANUFACTURER-EDIT).", "Editing and disabling a manufacturer are not available yet (GAP-2C2-MANUFACTURER-EDIT).")}</p>
    </Frame>
  );
}
