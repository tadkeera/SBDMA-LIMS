import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-RES-COLUMNS (M07). Read of the chromatography column register. Adding and editing columns has no write route yet (GAP-2C3-COLUMN-WRITE).
export default async function ColumnsPage() {
  const g = await guard("/res/columns");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/columns");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الأعمدة (${r.code}).`, `Could not load columns (${r.code}).`)} /> : (
        <Table head={[T(lang, "رمز العمود", "Asset code"), T(lang, "الشركة المصنّعة", "Manufacturer"), T(lang, "رقم القطعة", "Part no."), T(lang, "الرقم التسلسلي", "Serial"), T(lang, "الكيمياء", "Chemistry")]}
          rows={rowsOf(r).map((x) => [String(x.asset_code), String(x.manufacturer ?? "—"), String(x.part_no ?? "—"), String(x.serial_no ?? "—"), String(x.chemistry ?? "—")])}
          empty={T(lang, "لا توجد أعمدة مسجلة.", "No columns are registered.")} />
      )}
      <Section title={T(lang, "الإضافة والتعديل", "Add and edit")}>
        <p className="small muted">{T(lang, "إضافة الأعمدة وتعديلها غير متاحة بعد (GAP-2C3-COLUMN-WRITE).", "Adding and editing columns is not available yet (GAP-2C3-COLUMN-WRITE).")}</p>
      </Section>
    </Frame>
  );
}
