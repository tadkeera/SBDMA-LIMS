import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Std21 } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, type Spec, dash } from "@/lib/w1/spec";

// PG-SPEC-LIB (M06, Station 3C-1). Read-only. Shows the latest APPROVED version label only; unapproved drafts are never shown as reference.
export default async function SpecLibraryPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/spec/lib");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const res = await apiGet<Spec[]>("/api/v1/wf3/specifications");
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = (res.ok ? res.data : []).filter((s) => !q || [s.code, s.source_standard, s.scope].some((v) => (v ?? "").toLowerCase().includes(q)));
  return (
    <Frame g={g}>
      <form method="get" className="card" role="search" style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
        <label style={{ display: "grid", gap: 4 }}>
          <span>{T(lang, "بحث في المكتبة", "Search the library")}</span>
          <input name="q" defaultValue={sp.q ?? ""} dir="auto" />
        </label>
        <button type="submit" className="btn">{T(lang, "بحث", "Search")}</button>
      </form>
      {!res.ok ? <ErrorState text={SPEC_ERR(lang, T(lang, "مكتبة المواصفات", "the specification library"), res.code)} /> : (
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "المصدر الدستوري", "Source standard"), T(lang, "النطاق", "Scope"),
            T(lang, "آخر إصدار معتمد", "Latest approved version"), T(lang, "الحالة", "Status")]}
          rows={rows.map((s) => [
            <code key="c" dir="ltr">{s.code}</code>, dash(s.source_standard), dash(s.scope),
            <span key="v" dir="ltr">{dash(s.latest_approved_label)}</span>,
            s.is_active ? T(lang, "نشطة", "Active") : T(lang, "معطّلة", "Disabled"),
          ])}
          empty={T(lang, "لا توجد مواصفات في المكتبة تطابق معايير البحث الحالية.", "No specifications in the library match the current search.")} />
      )}
      <Std21 lang={lang} source="specifications (approved versions)" />
    </Frame>
  );
}
