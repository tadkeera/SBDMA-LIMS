import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, short, dashOr, type Deviation } from "@/lib/w1/les";

// PG-LES-DEVIATION (M10, Station 3C-3). Read-only: deviation capture has no DB write function yet (deferred, see report).
export default async function DeviationPage() {
  const g = await guard("/les/deviation");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const dev = await apiGet<Deviation[]>("/api/v1/wf3/deviations");
  return (
    <Frame g={g}>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      <p role="note" className="card">{T(lang, "عرض فقط: رصد الانحراف من الواجهة مؤجَّل، لأنه لا توجد دالة كتابة له في قاعدة البيانات بعد. المحلل لا يرى الانحرافات.", "Read-only: deviation capture from this screen is deferred because no write function exists in the database yet. Analysts see no deviations.")}</p>
      {!dev.ok ? <ErrorState text={LES_ERR(lang, T(lang, "الانحرافات", "the deviations"), dev.code)} /> : (
        <Table
          head={[T(lang, "المعرّف", "ID"), T(lang, "الوصف", "Description"), T(lang, "الشدة", "Severity"), T(lang, "الحالة", "Status"), T(lang, "سُجّل", "Recorded")]}
          rows={dev.data.map((d) => [
            <code key="i" dir="ltr">{short(d.id)}</code>,
            d.description,
            dashOr(d.severity),
            dashOr(d.status),
            <span key="t" dir="ltr">{d.created_at}</span>,
          ])}
          empty={T(lang, "لا توجد انحرافات مسجّلة.", "No deviations are recorded.")} />
      )}
    </Frame>
  );
}
