import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-PARAMS (M05). The parameter model (test parameters, LIST values, limits) is not in the database yet, so this screen shows the
// result type per test only (GAP-2C3-TEST-PARAMS). No parameter is invented here.
export default async function TestParamsPage() {
  const g = await guard("/tst/params");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/tests");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الفحوصات (${r.code}).`, `Could not load tests (${r.code}).`)} /> : (
        <Table head={[T(lang, "الفحص", "Test"), T(lang, "نوع النتيجة", "Result type")]}
          rows={rowsOf(r).map((t) => [`${String(t.code)} · ${String(t.name)}`, String(t.result_type ?? "—")])}
          empty={T(lang, "لا توجد فحوصات.", "No tests.")} />
      )}
      <Section title={T(lang, "المعاملات وقوائم القيم", "Parameters and value lists")}>
        <p className="small muted">{T(lang, "نموذج المعاملات (الحدود، الوحدات، قوائم LIST) غير موجود في قاعدة البيانات بعد. لن يُعرض أو يُدخل شيء من هذه البيانات قبل اعتماد النموذج (GAP-2C3-TEST-PARAMS).", "The parameter model (limits, units, LIST values) is not in the database yet. Nothing of it is shown or entered until the model is approved (GAP-2C3-TEST-PARAMS).")}</p>
      </Section>
    </Frame>
  );
}
