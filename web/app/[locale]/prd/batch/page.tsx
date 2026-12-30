import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-PRD-BATCH (M03). Register through POST /api/v1/batches. Hidden from ANALYST: wf_list_batches refuses ANALYST (GAP-2C2-BATCH-ANALYST, decided DEC-71).
export default async function BatchPage() {
  const g = await guard("/prd/batch");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const [b, p] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/batches"), apiGet<Record<string, unknown>[]>("/api/v1/products")]);
  const canWrite = !!user?.roles.some((x) => ["RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER"].includes(x));
  const today = new Date();
  const badge = (exp: string | null) => {
    if (!exp) return <Badge tone="warn">{T(lang, "غير محدد", "Not set")}</Badge>;
    const d = new Date(exp + "T00:00:00Z");
    if (d < today) return <Badge tone="bad">{T(lang, "منتهية", "Expired")}</Badge>;
    if (d.getTime() - today.getTime() < 90 * 86400000) return <Badge tone="warn">{T(lang, "قريبة الانتهاء", "Near expiry")}</Badge>;
    return <Badge tone="ok">{T(lang, "سارية", "Valid")}</Badge>;
  };
  return (
    <Frame g={g}>
      {!b.ok ? <ErrorState text={T(lang, `تعذر تحميل التشغيلات (${b.code}).`, `Could not load batches (${b.code}).`)} /> : (
        <Table head={[T(lang, "المنتج", "Product"), T(lang, "رقم التشغيلة", "Batch"), T(lang, "تاريخ التصنيع", "Mfg date"), T(lang, "تاريخ الانتهاء", "Expiry"), T(lang, "الصلاحية", "Validity")]}
          rows={rowsOf(b).map((x) => [
            <code key="p" dir="ltr">{String(x.product_code ?? "—")}</code>, String(x.batch_no),
            fmtDate(x.mfg_date as string | null, lang), fmtDate(x.expiry_date as string | null, lang),
            <span key="v">{badge((x.expiry_date as string | null) ?? null)}</span>,
          ])}
          empty={T(lang, "لا توجد تشغيلات مسجلة.", "No batches are registered.")} />
      )}
      {canWrite && rowsOf(p).length > 0 && (
        <Section title={T(lang, "تسجيل تشغيلة جديدة", "Register a new batch")}>
          <ApiForm lang={lang} endpoint="/api/v1/batches" submitLabel={T(lang, "حفظ التشغيلة", "Save batch")}
            fields={[
              { name: "product_id", label: T(lang, "المنتج", "Product"), type: "select", required: true,
                options: rowsOf(p).map((x) => ({ value: String(x.id), label: `${x.code} · ${x.name}` })) },
              { name: "batch_no", label: T(lang, "رقم التشغيلة", "Batch number"), type: "text", required: true, dir: "ltr" },
              { name: "mfg_date", label: T(lang, "تاريخ التصنيع", "Manufacture date"), type: "date" },
              { name: "expiry_date", label: T(lang, "تاريخ الانتهاء", "Expiry date"), type: "date" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
