import Link from "next/link";
import { guard, T, blindFor } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-DEPT-QUEUE (M04). Samples in the caller's scope (RLS, DEC-68 for ANALYST). Re-assignment and priority changes are not built (GAP-2C2-QUEUE-REASSIGN). Assignment is in PG-TST-ASSIGN.
export default async function DeptQueuePage() {
  const g = await guard("/dept/queue");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/samples");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الطابور (${r.code}).`, `Could not load the queue (${r.code}).`)} /> : (
        <Table head={[T(lang, "رقم العينة", "Sample"), T(lang, "الحالة", "Status"), T(lang, "إجراء", "Action")]}
          rows={rowsOf(r).map((x) => {
            const b = blindFor(x, user);
            return [<code key="s" dir="ltr">{String(b.sample_no)}</code>, String(b.status),
              <Link key="a" href={`/${lang}/tst/assign?sample=${String(b.id)}`}>{T(lang, "إسناد فحص", "Assign test")}</Link>];
          })}
          empty={T(lang, "طابور عمل القسم فارغ حالياً.", "The department queue is empty right now.")} />
      )}
      <p className="small muted">{T(lang, "إعادة الإسناد وتغيير الأولوية غير متاحين بعد (GAP-2C2-QUEUE-REASSIGN).", "Re-assignment and priority changes are not available yet (GAP-2C2-QUEUE-REASSIGN).")}</p>
    </Frame>
  );
}
