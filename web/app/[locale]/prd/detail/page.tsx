import { guard, T, blindFor, isAnalystOnly } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-PRD-DETAIL (M03). Read-only in this station (GAP-2C2-PRODUCT-EDIT). ANALYST sees no manufacturer, batches or matrix (BR-15).
export default async function DetailPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/prd/detail");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const analyst = isAnalystOnly(user);
  const sp = await searchParams;
  if (!sp.id) return <Frame g={g}><Empty text={T(lang, "اختر منتجاً من الدليل لعرض بطاقته.", "Choose a product from the catalogue to open its card.")} /></Frame>;
  const prods = await apiGet<Record<string, unknown>[]>("/api/v1/products");
  if (!prods.ok) return <Frame g={g}><ErrorState text={T(lang, `تعذر تحميل المنتج (${prods.code}).`, `Could not load the product (${prods.code}).`)} /></Frame>;
  const prod = rowsOf(prods).find((x) => x.id === sp.id);
  if (!prod) return <Frame g={g}><Empty text={T(lang, "المنتج غير موجود أو غير مرئي لدورك.", "The product does not exist or is not visible to your role.")} /></Frame>;
  const p = blindFor(prod, user);
  let manName: string | null = null;
  let batches: Record<string, unknown>[] = [];
  let matrix: Record<string, unknown>[] = [];
  if (!analyst) {
    const [m, b, mx] = await Promise.all([
      apiGet<{ id: string; name: string }[]>("/api/v1/manufacturers"),
      apiGet<Record<string, unknown>[]>("/api/v1/batches"),
      apiGet<Record<string, unknown>[]>("/api/v1/matrix-links"),
    ]);
    manName = rowsOf(m).find((x) => x.id === prod.manufacturer_id)?.name ?? null;
    batches = rowsOf(b).filter((x) => x.product_id === sp.id);
    matrix = rowsOf(mx).filter((x) => x.product_id === sp.id);
  }
  return (
    <Frame g={g}>
      <Section title={T(lang, "البيانات الأساسية", "Basic data")}>
        <p><code dir="ltr">{String(p.code)}</code> · {String(p.name)} · {T(lang, "الشكل", "Form")}: {String(p.dosage_form ?? "—")} · {T(lang, "التركيز", "Strength")}: {String(p.strength ?? "—")}</p>
        {!analyst && <p>{T(lang, "المصنّع", "Manufacturer")}: {manName ?? "—"}</p>}
      </Section>
      {!analyst && (
        <>
          <Section title={T(lang, "التشغيلات المرتبطة", "Linked batches")}>
            <Table head={[T(lang, "رقم التشغيلة", "Batch"), T(lang, "تاريخ التصنيع", "Mfg date"), T(lang, "تاريخ الانتهاء", "Expiry")]}
              rows={batches.map((b) => [String(b.batch_no), fmtDate(b.mfg_date as string | null, lang), fmtDate(b.expiry_date as string | null, lang)])}
              empty={T(lang, "لا توجد تشغيلات مسجلة لهذا المنتج.", "No batches are registered for this product.")} />
          </Section>
          <Section title={T(lang, "مصفوفة الفحوصات والمواصفات", "Test and specification matrix")}>
            <Table head={[T(lang, "نسخة الطريقة", "Method version"), T(lang, "حالة الطريقة", "Method status"), T(lang, "نسخة المواصفة", "Spec version"), T(lang, "حالة الربط", "Link status")]}
              rows={matrix.map((x) => [String(x.method_version_label ?? "—"), <Badge key="m" tone={x.method_approval_status === "Effective" ? "ok" : "warn"}>{String(x.method_approval_status ?? "—")}</Badge>, String(x.spec_version_label ?? "—"), <Badge key="l" tone={x.approval_status === "Approved" ? "ok" : "warn"}>{String(x.approval_status)}</Badge>])}
              empty={T(lang, "لم تُضبط مصفوفة الفحوصات لهذا المنتج.", "The test matrix is not set up for this product.")} />
          </Section>
        </>
      )}
    </Frame>
  );
}
