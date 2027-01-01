import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-FAILED (M20, Station 6C-2). Reads the queue filtered to FAILED. Retry keeps the same idempotency_key (AT-24).
// Retry roles: ANALYST, RECEPTION_OFFICER, SUPER_ADMIN, QA_OFFICER (AUDITOR is read-only).
export default async function OffFailedPage() {
  const g = await guard("/off/failed");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/offline/queue?status=FAILED");
  const canRetry = ["ANALYST", "RECEPTION_OFFICER", "SUPER_ADMIN", "QA_OFFICER"].some((x) => hasRole(user, x));
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الإخفاقات (${r.code}).`, `Could not load failures (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "النوع", "Type"), T(lang, "العملية", "Operation"), T(lang, "المحاولات", "Retries"), T(lang, "آخر إضافة (UTC)", "Queued (UTC)"), T(lang, "مفتاح عدم التكرار", "Idempotency key"), T(lang, "معرّف العنصر", "Queue item")]}
          rows={rowsOf(r).map((x) => [
            String(x.entity_type ?? "—"), <span key="o" dir="ltr">{String(x.operation ?? "—")}</span>, String(x.retry_count ?? 0),
            <span key="q" dir="ltr">{String(x.queued_at ?? "—").slice(0, 19)}</span>,
            <code key="k" dir="ltr">{String(x.idempotency_key ?? "—").slice(0, 12)}</code>,
            <code key="i" dir="ltr">{String(x.id ?? "—").slice(0, 8)}</code>,
          ])}
          empty={T(lang, "لا توجد عمليات مزامنة فاشلة حالياً.", "No failed sync operations right now.")}
        />
      )}
      {canRetry && (
        <Section title={T(lang, "إعادة المحاولة (بنفس مفتاح عدم التكرار)", "Retry (same idempotency key)")}>
          <ActionPanel lang={lang} title={T(lang, "إعادة المحاولة", "Retry")} endpoint="/api/v1/wf6/offline/queue/{id}/retry"
            pathParam={{ label: T(lang, "معرّف العنصر (UUID)", "Queue item id (UUID)"), placeholder: "00000000-0000-0000-0000-000000000000" }}
            submitLabel={T(lang, "إعادة المحاولة", "Retry")} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C2-09" ar="سبب الفشل ورمز التتبع (STD-28) غير معروضين: 6B لا يربطهما بالعنصر؛ الأحداث في سجل التدقيق فقط." en="The failure reason and trace code (STD-28) are not shown: 6B does not join them to the item; events are only in the audit history." />
      <Gap lang={lang} id="GAP-6C2-10" ar="لا يوجد استبعاد موثّق لعنصر مرفوض نهائياً؛ الإجراء غير متاح." en="No documented dismissal of a permanently rejected item; that action is not available." />
    </Frame>
  );
}
