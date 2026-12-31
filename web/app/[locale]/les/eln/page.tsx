import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty, Badge } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, UUID_RE, dashOr, type ElnEntry } from "@/lib/w1/les";

// PG-LES-ELN (M10, Station 3C-3). Read-only view of the ELN entries of a run. Templates, signing and amendments are not in this station's DB functions (deferred).
export default async function ElnPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/eln");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const run = sp.run ?? "";
  if (!UUID_RE.test(run)) {
    return <Frame g={g}><Empty text={T(lang, "اختر تشغيلاً من «مساحة تنفيذ التشغيل» أولاً.", "Choose a run from the run workspace first.")} /></Frame>;
  }
  const eln = await apiGet<ElnEntry[]>(`/api/v1/wf3/runs/${run}/eln`);
  return (
    <Frame g={g}>
      <p><Link href="/les/steps">{T(lang, "← خطوات التنفيذ", "← Steps")}</Link></p>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      <p role="note" className="card">{T(lang, "عرض فقط: قوالب دفتر المختبر والتوقيع والملاحق مؤجلة ولم تُنفَّذ في هذه المحطة.", "Read-only: ELN templates, signing and amendments are deferred and not built in this station.")}</p>
      {!eln.ok ? <ErrorState text={LES_ERR(lang, T(lang, "دفتر المختبر", "the ELN"), eln.code)} /> : (
        <Table
          head={[T(lang, "الإدخال", "Entry"), T(lang, "الحالة", "Status"), T(lang, "عدد الخطوات", "Steps"), T(lang, "وُقِّع", "Signed"), T(lang, "أُنشئ", "Created")]}
          rows={eln.data.map((e) => [
            <code key="i" dir="ltr">{e.id.slice(0, 8)}</code>,
            e.status ? <Badge key="s">{e.status}</Badge> : "—",
            String(e.steps.length),
            <span key="g" dir="ltr">{dashOr(e.signed_at)}</span>,
            <span key="c" dir="ltr">{e.created_at}</span>,
          ])}
          empty={T(lang, "لا يوجد إدخال في دفتر المختبر لهذا التشغيل بعد.", "No ELN entry exists for this run yet.")} />
      )}
    </Frame>
  );
}
