import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { BlockedOffline, Gap } from "@/components/w6/Notices";
import { GateCheckPanel } from "@/components/w6/OfflinePanels";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-QUEUE (M20, Station 6C-2). Reads /api/v1/wf6/offline/queue. Roles per CSV. AUDITOR is read-only (0058).
export default async function OffQueuePage() {
  const g = await guard("/off/queue");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/offline/queue");
  const canGate = !hasRole(user, "AUDITOR");
  return (
    <Frame g={g}>
      <BlockedOffline lang={lang} />
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الطابور (${r.code}).`, `Could not load the queue (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "النوع", "Type"), T(lang, "المعرّف", "Id"), T(lang, "العملية", "Operation"), T(lang, "الحالة", "Status"), T(lang, "المحاولات", "Retries"), T(lang, "أُضيف (UTC)", "Queued (UTC)"), T(lang, "مفتاح عدم التكرار", "Idempotency key")]}
          rows={rowsOf(r).map((x) => [
            String(x.entity_type ?? "—"), <span key="e" dir="ltr">{String(x.entity_id ?? "—")}</span>, <span key="o" dir="ltr">{String(x.operation ?? "—")}</span>,
            String(x.status ?? "—"), String(x.retry_count ?? 0), <span key="q" dir="ltr">{String(x.queued_at ?? "—").slice(0, 19)}</span>,
            <code key="k" dir="ltr">{String(x.idempotency_key ?? "—").slice(0, 12)}</code>,
          ])}
          empty={T(lang, "طابور المزامنة فارغ — جميع العمليات متزامنة مع الخادم.", "The sync queue is empty. All operations are synced with the server.")}
        />
      )}
      {canGate && (
        <Section title={T(lang, "فحص البوابة", "Gate check")}>
          <GateCheckPanel lang={lang} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C2-01" ar="لا يوجد مسار مزامنة دفعية من الخادم؛ التشغيل الدفعي غير متاح." en="No server batch-sync route; batch run is not available." />
      <Gap lang={lang} id="GAP-6C2-02" ar="لا يوجد مسار لإلغاء عنصر قبل مزامنته؛ الإلغاء غير متاح." en="No route to cancel a queue item before sync; cancel is not available." />
    </Frame>
  );
}
