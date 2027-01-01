import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { AdvisoryBanner } from "@/components/w6/Notices";
import { apiGet } from "@/lib/w1/serverApi";

// PG-AI-SEARCH (M18, Station 6C-1; 6D-FIX GAP-6C1-07). Local deterministic search over indexed sections the caller may see.
// The ACL (w6_ai_source_visible) and blinding are enforced by the database. Nothing is saved; no external provider.
type Hit = { source_id: string; page_number: number | null; section_path: string; score: number };
type SearchBody = { status: string; results: Hit[] };

export default async function AiSearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const g = await guard("/ai/search");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 200);
  const r = query.length >= 3 ? await apiGet<SearchBody>(`/api/v1/wf6/ai/search?q=${encodeURIComponent(query)}`) : null;
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "بحث في الأقسام المرئية لك", "Search sections visible to you")}>
        <form method="get" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input name="q" dir="auto" minLength={3} maxLength={200} defaultValue={query} required
            aria-label={T(lang, "عبارة البحث", "Search text")} style={{ flex: 1 }} />
          <button className="btn" type="submit">{T(lang, "بحث", "Search")}</button>
        </form>
        {query.length < 3 ? <p>{T(lang, "أدخل عبارة من 3 أحرف على الأقل.", "Enter at least 3 characters.")}</p> :
          !r || !r.ok ? <ErrorState text={T(lang, `تعذر البحث (${r?.ok === false ? r.code : "—"}).`, `Search failed (${r?.ok === false ? r.code : "—"}).`)} /> : (
          <>
            {r.data.status === "GATE_REFUSED" || r.data.status === "BLOCKED" ? <p>{T(lang, "البحث محجوب بواسطة بوابة الإخراج.", "Search is blocked by the output gate.")}</p> : null}
            <Table
              head={[T(lang, "معرّف المصدر", "Source id"), T(lang, "الصفحة", "Page"), T(lang, "مسار القسم", "Section path"), T(lang, "درجة الصلة", "Relevance")]}
              rows={(r.data.results ?? []).map((x) => [
                <code key="s" dir="ltr">{String(x.source_id).slice(0, 8)}</code>,
                <span key="p" dir="ltr">{x.page_number ?? "—"}</span>,
                <span key="c" dir="ltr">{String(x.section_path)}</span>,
                <span key="r" dir="ltr">{String(x.score)}</span>,
              ])}
              empty={T(lang, "لا توجد أقسام مرئية لك تطابق البحث.", "No visible sections match this search.")}
            />
          </>
        )}
      </Section>
    </Frame>
  );
}
