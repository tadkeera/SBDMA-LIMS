import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, UUID_RE, dashOr, type QcRun } from "@/lib/w1/les";

// PG-LES-QC (M10, Station 3C-3). Read-only: no QC write function exists in the DB yet (deferred, see report).
export default async function QcPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/qc");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const run = sp.run ?? "";
  if (!UUID_RE.test(run)) {
    return <Frame g={g}><Empty text={T(lang, "اختر تشغيلاً من «مساحة تنفيذ التشغيل» أولاً.", "Choose a run from the run workspace first.")} /></Frame>;
  }
  const qc = await apiGet<QcRun[]>(`/api/v1/wf3/runs/${run}/qc`);
  return (
    <Frame g={g}>
      <p><Link href="/les/run">{T(lang, "← مساحة تنفيذ التشغيل", "← Run workspace")}</Link></p>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      <p role="note" className="card">{T(lang, "عرض فقط: تسجيل تشغيلات ضبط الجودة مؤجَّل، لأنه لا توجد دالة كتابة لها في قاعدة البيانات بعد.", "Read-only: recording QC runs is deferred because no QC write function exists in the database yet.")}</p>
      {!qc.ok ? <ErrorState text={LES_ERR(lang, T(lang, "ضبط الجودة", "the QC runs"), qc.code)} /> : (
        <Table
          head={[T(lang, "النوع", "Type"), T(lang, "النتيجة", "Outcome"), T(lang, "المراجع", "Reviewer"), T(lang, "سُجّل", "Recorded")]}
          rows={qc.data.map((q) => [
            q.qc_type,
            dashOr(q.outcome),
            dashOr(q.reviewer),
            <span key="t" dir="ltr">{q.created_at}</span>,
          ])}
          empty={T(lang, "لا توجد تشغيلات ضبط جودة لهذا التشغيل.", "No QC runs exist for this run.")} />
      )}
    </Frame>
  );
}
