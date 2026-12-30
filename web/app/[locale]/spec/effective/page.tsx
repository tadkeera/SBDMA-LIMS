import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Std21, Badge, Empty, Section } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, type Spec, type SpecVersion, todayUtc, dash } from "@/lib/w1/spec";

// PG-SPEC-EFFECTIVE (M06, Station 3C-1). Dates in UTC (server clock). Read-only here: overlaps and near-expiry are flagged.
const DAY = 86_400_000;
const ms = (d: string) => Date.parse(d + "T00:00:00Z");

export default async function EffectivePage() {
  const g = await guard("/spec/effective");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const today = todayUtc();
  const specs = await apiGet<Spec[]>("/api/v1/wf3/specifications");
  if (!specs.ok) return <Frame g={g}><ErrorState text={SPEC_ERR(lang, T(lang, "المواصفات", "the specifications"), specs.code)} /></Frame>;
  const items: { spec: Spec; v: SpecVersion; status: string; overlap: boolean }[] = [];
  let failed: string | null = null;
  for (const s of specs.data) {
    const vs = await apiGet<SpecVersion[]>(`/api/v1/wf3/specifications/${s.id}/versions`);
    if (!vs.ok) { failed = vs.code; break; }
    const approved = vs.data.filter((v) => v.is_approved);
    for (const v of approved) {
      const from = v.effective_from, to = v.effective_to;
      const status = from && from > today ? "scheduled" : to && to < today ? "expired" : "current";
      const overlap = approved.some((o) => o.id !== v.id && (!from || !o.effective_to || from <= o.effective_to) && (!to || !o.effective_from || o.effective_from <= to));
      items.push({ spec: s, v, status, overlap });
    }
  }
  const label: Record<string, string> = {
    current: T(lang, "سارٍ", "Current"), scheduled: T(lang, "مجدول", "Scheduled"), expired: T(lang, "منتهٍ", "Expired"),
  };
  const soon = (v: SpecVersion) => v.effective_to && ms(v.effective_to) - ms(today) <= 30 * DAY && ms(v.effective_to) >= ms(today);
  return (
    <Frame g={g}>
      {failed ? <ErrorState text={SPEC_ERR(lang, T(lang, "تواريخ السريان", "the effective dates"), failed)} /> : items.length === 0 ? (
        <Empty text={T(lang, "لا توجد إصدارات معتمدة ضمن نافذة العرض.", "No approved versions fall in the display window.")} />
      ) : (
        <Table
          head={[T(lang, "المواصفة", "Specification"), T(lang, "الإصدار", "Version"), T(lang, "ساري من", "From"), T(lang, "ساري حتى", "To"),
            T(lang, "الحالة", "Status"), T(lang, "تنبيه", "Alert")]}
          rows={items.map((i) => [
            <code key="c" dir="ltr">{i.spec.code}</code>, <span key="v" dir="ltr">{i.v.version_label}</span>,
            <span key="f" dir="ltr">{dash(i.v.effective_from)}</span>, <span key="t" dir="ltr">{dash(i.v.effective_to)}</span>,
            label[i.status],
            i.overlap ? <Badge key="a" tone="bad">{T(lang, "تداخل زمني مع إصدار معتمد آخر", "Overlaps another approved version")}</Badge>
              : soon(i.v) ? <Badge key="a" tone="warn">{T(lang, "ينتهي خلال 30 يوماً", "Expires within 30 days")}</Badge> : "—",
          ])}
          empty="" />
      )}
      <Section title={T(lang, "ملاحظة", "Note")}>
        <p className="small">{T(lang, "تواريخ السريان تُحدَّد عند إنشاء الإصدار، ولا يوجد حالياً تعديل لها من هذه الشاشة.", "Effective dates are set when a version is created. This screen cannot change them yet.")}</p>
      </Section>
      <Std21 lang={lang} source="specification_versions (approved)" generated={new Date().toISOString()} />
    </Frame>
  );
}
