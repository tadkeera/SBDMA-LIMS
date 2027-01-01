import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-HISTORY (M20, Station 6C-2). Append-only sync audit (sync_audit_events). Read only. Includes the
// OFFLINE_OPERATION_PROHIBITED rows written by the server gate. Filter by device (UUID) through GET.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OffHistoryPage({ searchParams }: { searchParams: Promise<{ device_id?: string }> }) {
  const g = await guard("/off/history");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const sp = await searchParams;
  const device = sp.device_id && UUID_RE.test(sp.device_id) ? sp.device_id : "";
  const r = await apiGet<Record<string, unknown>[]>(`/api/v1/wf6/offline/history${device ? `?device_id=${device}` : ""}`);
  return (
    <Frame g={g}>
      <form method="get" className="card" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          {T(lang, "تصفية حسب الجهاز (UUID)", "Filter by device (UUID)")}
          <input name="device_id" dir="ltr" defaultValue={device} placeholder="00000000-0000-0000-0000-000000000000" />
        </label>
        <button type="submit">{T(lang, "تطبيق", "Apply")}</button>
      </form>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل السجل (${r.code}).`, `Could not load the history (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "الوقت (UTC)", "Time (UTC)"), T(lang, "نوع الحدث", "Event type"), T(lang, "الجهاز", "Device"), T(lang, "عنصر الطابور", "Queue item"), T(lang, "التفاصيل", "Details")]}
          rows={rowsOf(r).map((x) => [
            <span key="t" dir="ltr">{String(x.occurred_at ?? "—").slice(0, 19)}</span>,
            <code key="e" dir="ltr">{String(x.event_type ?? "—")}</code>,
            <code key="d" dir="ltr">{String(x.device_id ?? "—").slice(0, 8)}</code>,
            <code key="q" dir="ltr">{x.queue_item_id ? String(x.queue_item_id).slice(0, 8) : "—"}</code>,
            <span key="r" dir="ltr">{String(x.details_ref ?? "—")}</span>,
          ])}
          empty={T(lang, "لا توجد أحداث مزامنة مسجلة ضمن الفترة المختارة.", "No sync events are recorded for the selected filter.")}
        />
      )}
      <Section title={T(lang, "التصدير", "Export")}>
        <p className="small muted">{T(lang, "التصدير غير متاح (GAP-6C2-05).", "Export is not available (GAP-6C2-05).")}</p>
      </Section>
      <Gap lang={lang} id="GAP-6C2-14" ar="سجلات بوابة الحظر لا تحمل معرّف الجهاز، لذلك لا يرى المالك محاولاته المرفوضة هنا؛ يراها SUPER_ADMIN وQA_OFFICER وAUDITOR فقط." en="Gate refusal rows carry no device id, so the owner does not see their own refused attempts here; only SUPER_ADMIN, QA_OFFICER and AUDITOR see them." />
      <Gap lang={lang} id="GAP-6C2-05" ar="لا يوجد مسار تصدير للسجل، ولا تصفية بالفترة أو المستخدم، ولا عرض محلي لآخر 20 حدثاً دون اتصال." en="No history export route, no period or user filter, and no local view of the last 20 events offline." />
    </Frame>
  );
}
