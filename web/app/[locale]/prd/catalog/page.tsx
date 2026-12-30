import Link from "next/link";
import { guard, T, blindFor, isAnalystOnly } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-PRD-CATALOG (M03). ANALYST: the API projection drops manufacturer_id (BR-15); this page never asks for manufacturers as ANALYST.
export default async function CatalogPage() {
  const g = await guard("/prd/catalog");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const analyst = isAnalystOnly(user);
  const canCreate = !analyst && !!user?.roles.some((r) => ["DEPT_MANAGER", "QA_OFFICER", "RECEPTION_OFFICER"].includes(r));
  const prods = await apiGet<Record<string, unknown>[]>("/api/v1/products");
  const mans = analyst ? null : await apiGet<{ id: string; name: string }[]>("/api/v1/manufacturers");
  const manById = new Map(rowsOf(mans ?? { ok: true, data: [] }).map((m) => [m.id, m.name]));
  const rows = rowsOf(prods).map((r) => blindFor(r, user));
  return (
    <Frame g={g}>
      {!prods.ok ? <ErrorState text={ERR(lang, "دليل المنتجات", prods.code)} /> : (
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "الشكل الصيدلاني", "Dosage form"), T(lang, "التركيز", "Strength"), ...(analyst ? [] : [T(lang, "المصنّع", "Manufacturer")])]}
          rows={rows.map((p) => [
            <Link key="c" href={`/${lang}/prd/detail?id=${String(p.id)}`}><code dir="ltr">{String(p.code)}</code></Link>,
            String(p.name ?? ""), String(p.dosage_form ?? "—"), String(p.strength ?? "—"),
            ...(analyst ? [] : [manById.get(String(p.manufacturer_id)) ?? "—"]),
          ])}
          empty={T(lang, "لا توجد منتجات دوائية مسجلة.", "No pharmaceutical products are registered.")} />
      )}
      {canCreate && (
        <Section title={T(lang, "إضافة منتج جديد", "Add a new product")}>
          <ApiForm lang={lang} endpoint="/api/v1/products" submitLabel={T(lang, "حفظ المنتج", "Save product")}
            fields={[
              { name: "code", label: T(lang, "رمز المنتج (فريد)", "Product code (unique)"), type: "text", required: true, dir: "ltr" },
              { name: "name", label: T(lang, "اسم المنتج", "Product name"), type: "text", required: true },
              { name: "dosage_form", label: T(lang, "الشكل الصيدلاني", "Dosage form"), type: "text" },
              { name: "strength", label: T(lang, "التركيز", "Strength"), type: "text" },
              { name: "manufacturer_id", label: T(lang, "المصنّع", "Manufacturer"), type: "select", required: true,
                options: rowsOf(mans ?? { ok: true, data: [] }).map((m) => ({ value: m.id, label: m.name })) },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "تعديل المنتج وتعطيله غير متاحين بعد: لا توجد دالة تحديث في قاعدة البيانات (GAP-2C2-PRODUCT-EDIT).", "Editing and disabling a product are not available yet: no update function exists in the database (GAP-2C2-PRODUCT-EDIT).")}</p>
    </Frame>
  );
}
const ERR = (lang: "ar" | "en", what: string, code: string) => T(lang, `تعذر تحميل ${what} (${code}).`, `Could not load ${what} (${code}).`);
