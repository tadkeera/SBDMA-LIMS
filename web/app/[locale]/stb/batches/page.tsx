// PG-STB-BATCHES (M09, 3C-5). Batches available for stability. Read only: 0030 has no batch-deposit RPC (logged gap).
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbBatch, STB_NOTE } from "@/lib/w1/stb";
import { dashOr } from "@/lib/w1/les";

export default async function Page() {
  const g = await guard("/stb/batches");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<StbBatch[]>("/api/v1/wf3/stability/batches");
  return (
    <Frame g={g}>
      <Section title={T(lang, "تشغيلات الثباتية", "Stability batches")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل التشغيلات. (${r.code})`, `Could not load batches. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "رقم التشغيلة", "Batch no"), T(lang, "المنتج", "Product"), T(lang, "تاريخ الإنتاج", "Mfg date"), T(lang, "الانتهاء", "Expiry"), T(lang, "الدراسات", "Studies")]}
            rows={r.data.map((b) => [<code key="b" dir="ltr">{b.batch_no}</code>, b.product_code ?? "—", dashOr(b.mfg_date), dashOr(b.expiry_date), String(b.study_count)])}
            empty={T(lang, "لا توجد تشغيلات.", "No batches.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
