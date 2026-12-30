import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-QUEUE (M05). Read of the assignment queue. Quick re-assignment and bottleneck monitoring are not built (GAP-2C3-QUEUE-REASSIGN). Assignment itself is on PG-TST-ASSIGN.
export default async function AssignQueuePage() {
  const g = await guard("/tst/queue");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/test-assignments");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الطابور (${r.code}).`, `Could not load the queue (${r.code}).`)} /> : (
        <Table head={[T(lang, "العينة", "Sample"), T(lang, "الفحص", "Test"), T(lang, "المحلل", "Analyst"), T(lang, "إجراء", "Action")]}
          rows={rowsOf(r).map((a) => [String(a.sample_id).slice(0, 8), String(a.test_id).slice(0, 8), String(a.analyst_id).slice(0, 8),
            <Link key="l" href={`/${lang}/tst/assign?sample=${String(a.sample_id)}`}>{T(lang, "فتح الإسناد", "Open assignment")}</Link>])}
          empty={T(lang, "طابور الإسناد فارغ.", "The assignment queue is empty.")} />
      )}
      <Section title={T(lang, "إعادة الإسناد السريع", "Quick re-assignment")}>
        <p className="small muted">{T(lang, "إعادة الإسناد من الطابور غير متاحة بعد (GAP-2C3-QUEUE-REASSIGN).", "Re-assignment from the queue is not available yet (GAP-2C3-QUEUE-REASSIGN).")}</p>
      </Section>
    </Frame>
  );
}
