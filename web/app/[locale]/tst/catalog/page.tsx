import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-CATALOG (M05). Read through GET /api/v1/tests (RPC wf_list_test_definitions). No test create or edit route exists yet (GAP-2C3-TEST-WRITE).
export default async function TestCatalogPage() {
  const g = await guard("/tst/catalog");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/tests");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل كتالوج الفحوصات (${r.code}).`, `Could not load the test catalogue (${r.code}).`)} /> : (
        <Table head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "نوع النتيجة", "Result type")]}
          rows={rowsOf(r).map((t) => [<Link key="c" href={`/${lang}/tst/detail?id=${String(t.id)}`}><code dir="ltr">{String(t.code)}</code></Link>, String(t.name), String(t.result_type ?? "—")])}
          empty={T(lang, "لا توجد فحوصات معرّفة بعد.", "No tests are defined yet.")} />
      )}
      <p className="small muted">{T(lang, "إضافة الفحوصات وتعديلها غير متاحين بعد (GAP-2C3-TEST-WRITE).", "Adding and editing tests are not available yet (GAP-2C3-TEST-WRITE).")}</p>
    </Frame>
  );
}
