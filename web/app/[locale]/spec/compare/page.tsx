import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Std21, Empty } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, type Spec, type SpecVersion, type LimitSet, limitText, dash } from "@/lib/w1/spec";

// PG-SPEC-COMPARE (M06, Station 3C-1). Read-only diff of two versions of one specification. Export is a CSV with the STD-21 header.
export default async function ComparePage({ searchParams }: { searchParams: Promise<{ spec?: string; a?: string; b?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/spec/compare");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const spec = sp.spec ?? "";
  if (!spec) return <Frame g={g}><Empty text={T(lang, "اختر مواصفة ثم إصدارين للمقارنة.", "Choose a specification and two versions to compare.")} /></Frame>;
  const vers = await apiGet<SpecVersion[]>(`/api/v1/wf3/specifications/${spec}/versions`);
  if (!vers.ok) return <Frame g={g}><ErrorState text={SPEC_ERR(lang, T(lang, "إصدارات المواصفة", "the specification versions"), vers.code)} /></Frame>;
  const list = vers.data;
  const pick = (id: string | undefined, fallback: number) => list.find((v) => v.id === id) ?? list[fallback];
  const va = pick(sp.a, 0), vb = pick(sp.b, list.length - 1);
  if (list.length < 2) return <Frame g={g}><Empty text={T(lang, "لا يوجد إصدار آخر للمقارنة معه حالياً.", "There is no other version to compare with yet.")} /></Frame>;
  const [la, lb] = await Promise.all([
    apiGet<LimitSet>(`/api/v1/wf3/spec-versions/${va.id}/limits`),
    apiGet<LimitSet>(`/api/v1/wf3/spec-versions/${vb.id}/limits`),
  ]);
  if (!la.ok || !lb.ok) return <Frame g={g}><ErrorState text={SPEC_ERR(lang, T(lang, "أحد الإصدارين", "one of the selected versions"), (!la.ok ? la.code : lb.ok ? "" : lb.code))} /></Frame>;
  const byA = new Map(la.data.limits.map((l) => [l.parameter, l]));
  const byB = new Map(lb.data.limits.map((l) => [l.parameter, l]));
  const params = [...new Set([...byA.keys(), ...byB.keys()])].sort();
  const diff = params.map((p) => {
    const x = byA.get(p), y = byB.get(p);
    const status = !x ? T(lang, "مضاف في B", "Added in B") : !y ? T(lang, "محذوف في B", "Removed in B")
      : x.comparator !== y.comparator || x.lower !== y.lower || x.upper !== y.upper || x.unit_code !== y.unit_code || x.qualitative_rule !== y.qualitative_rule
        ? T(lang, "متغيّر", "Changed") : T(lang, "دون تغيير", "Unchanged");
    return { p, a: x ? limitText(x) : "—", b: y ? limitText(y) : "—", status };
  });
  const csvEsc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = [
    `Source,${csvEsc(dash(lb.data.version_label))}`, `Generated (UTC),${new Date().toISOString()}`,
    `Requested by,${csvEsc(user?.displayName ?? "")}`, `Version A,${csvEsc(va.version_label)}`, `Version B,${csvEsc(vb.version_label)}`, "",
    "Parameter,Version A,Version B,Status",
  ];
  const csv = [...header, ...diff.map((d) => [d.p, d.a, d.b, d.status].map((x) => csvEsc(String(x))).join(","))].join("\n");
  const href = `data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + csv)}`;
  const opts = (sel: string, cur: string) => list.map((v) => <option key={v.id} value={v.id} selected={v.id === cur}>{v.version_label}</option>);
  return (
    <Frame g={g}>
      <form method="get" className="card" role="search" style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
        <input type="hidden" name="spec" value={spec} />
        <label style={{ display: "grid", gap: 4 }}><span>{T(lang, "الإصدار A", "Version A")}</span><select name="a" defaultValue={va.id}>{opts("a", va.id)}</select></label>
        <label style={{ display: "grid", gap: 4 }}><span>{T(lang, "الإصدار B", "Version B")}</span><select name="b" defaultValue={vb.id}>{opts("b", vb.id)}</select></label>
        <button type="submit" className="btn">{T(lang, "قارن", "Compare")}</button>
      </form>
      <Table
        head={[T(lang, "المعامل", "Parameter"), T(lang, "الإصدار A", "Version A"), T(lang, "الإصدار B", "Version B"), T(lang, "الفرق", "Difference")]}
        rows={diff.map((d) => [<span key="p" dir="auto">{d.p}</span>, <span key="a" dir="ltr">{d.a}</span>, <span key="b" dir="ltr">{d.b}</span>, d.status])}
        empty={T(lang, "لا توجد حدود في أحد الإصدارين.", "Neither version has limits.")} />
      <p><a href={href} download={`compare-${va.version_label}-vs-${vb.version_label}.csv`} className="btn">{T(lang, "تصدير المقارنة (CSV)", "Export comparison (CSV)")}</a></p>
      <Std21 lang={lang} source={`specification versions ${va.version_label} vs ${vb.version_label}`} />
    </Frame>
  );
}
