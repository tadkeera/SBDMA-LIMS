import { guard, T } from "@/lib/w1/core";
import { Frame, ErrorState } from "@/lib/w1/ui";
import { Gap } from "@/components/w6/Notices";
import { CachePanel } from "@/components/w6/OfflinePanels";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-CACHE (M20, Station 6C-2). Roles: ANALYST, RECEPTION_OFFICER (CSV). Reads /api/v1/wf6/offline/cache-eligibility.
export default async function OffCachePage() {
  const g = await guard("/off/cache");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/offline/cache-eligibility");
  const rows = r.ok ? rowsOf(r).map((x) => ({
    operation: String(x.operation ?? ""), data_class: String(x.data_class ?? ""),
    offline_mode: String(x.offline_mode ?? ""), max_age: Number(x.max_age ?? 0),
  })) : [];
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل قواعد الكاش (${r.code}).`, `Could not load cache rules (${r.code}).`)} /> : <CachePanel lang={lang} rows={rows} />}
      <Gap lang={lang} id="GAP-6C2-07" ar="الواجهة تخزن لقطة سياسة الكاش فقط؛ لا يوجد في 6B مسار يعيد بيانات المهام المسندة لتخزينها محلياً." en="The UI stores only the cache policy snapshot; 6B has no route that returns assigned task data to cache." />
      <Gap lang={lang} id="GAP-6C2-13" ar="مدة max_age مقروءة كثوانٍ؛ تأكيد الوحدة من المالك مطلوب." en="max_age is read as seconds; the owner must confirm the unit." />
    </Frame>
  );
}
