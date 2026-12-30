import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty, Section } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-DETAIL (M05). Read-only: no test update route exists (GAP-2C3-TEST-WRITE).
export default async function TestDetailPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/tst/detail");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const sp = await searchParams;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/tests");
  if (!r.ok) return <Frame g={g}><ErrorState text={T(lang, `تعذر تحميل الفحص (${r.code}).`, `Could not load the test (${r.code}).`)} /></Frame>;
  const t = rowsOf(r).find((x) => x.id === sp.id);
  if (!t) return <Frame g={g}><Empty text={T(lang, "اختر فحصاً من الكتالوج.", "Choose a test from the catalogue.")} /></Frame>;
  return (
    <Frame g={g}>
      <Section title={T(lang, "بيانات الفحص", "Test data")}>
        <Table head={[T(lang, "الحقل", "Field"), T(lang, "القيمة", "Value")]}
          rows={[[T(lang, "الرمز", "Code"), String(t.code)], [T(lang, "الاسم", "Name"), String(t.name)], [T(lang, "نوع النتيجة", "Result type"), String(t.result_type ?? "—")], [T(lang, "الإصدار", "Version"), String(t.version)]]}
          empty="" />
      </Section>
      <p className="small muted">{T(lang, "تعديل إعدادات الفحص غير متاح بعد (GAP-2C3-TEST-WRITE).", "Editing test settings is not available yet (GAP-2C3-TEST-WRITE).")}</p>
    </Frame>
  );
}
