import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-AI-SEARCH (M18, Station 6C-1). The 6B API has no semantic search route (GAP-6C1-07).
// This page shows the sources the caller may see (the ACL is enforced by the API and the database), and states the gap.
export default async function AiSearchPage() {
  const g = await guard("/ai/search");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/sources");
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "المصادر المرئية لك", "Sources visible to you")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل المصادر (${r.code}).`, `Could not load sources (${r.code}).`)} /> : (
          <Table
            head={[T(lang, "معرّف المصدر", "Source id"), T(lang, "التصنيف", "Classification"), T(lang, "نطاق الوصول", "Access scope"), T(lang, "حالة الفهرسة", "Indexing")]}
            rows={rowsOf(r).map((x) => [<code key="s" dir="ltr">{String(x.id)}</code>, String(x.classification ?? "—"), String(x.access_scope ?? "—"), String(x.indexing_status ?? "—")])}
            empty={T(lang, "لا توجد مصادر مرئية لك.", "No sources are visible to you.")}
          />
        )}
      </Section>
      <Gap lang={lang} id="GAP-6C1-07" ar="لا يوجد في واجهة 6B مسار بحث دلالي أو بالكلمات المفتاحية، ولا نتائج مقتطفات مع درجة الصلة." en="The 6B API has no semantic or keyword search route and no snippet results with relevance scores." />
    </Frame>
  );
}
