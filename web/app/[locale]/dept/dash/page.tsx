import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-DEPT-DASH (M04). Live counts only (samples by status, assignments). Turnaround and capacity indicators are not built (GAP-2C2-DEPT-DASH-KPI).
// Counts come from RLS-filtered API reads: a department manager sees only their scope.
export default async function DeptDashPage() {
  const g = await guard("/dept/dash");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const [s, a] = await Promise.all([apiGet<{ status: string }[]>("/api/v1/samples"), apiGet<Record<string, unknown>[]>("/api/v1/test-assignments")]);
  const byStatus = new Map<string, number>();
  for (const x of rowsOf(s)) byStatus.set(x.status, (byStatus.get(x.status) ?? 0) + 1);
  const err = !s.ok ? s : !a.ok ? a : null;
  return (
    <Frame g={g}>
      {err ? <ErrorState text={T(lang, `تعذر تحميل مؤشرات القسم (${err.code}).`, `Could not load department indicators (${err.code}).`)} /> : (
        <>
          <p className="small muted">{T(lang, "قراءة مباشرة من قاعدة البيانات عبر الواجهة، وليست لقطة مجمّدة. مؤشرات زمن الإنجاز والسعة غير متاحة بعد (GAP-2C2-DEPT-DASH-KPI).", "Live read through the API, not a frozen snapshot. Turnaround and capacity indicators are not available yet (GAP-2C2-DEPT-DASH-KPI).")}</p>
          <Table head={[T(lang, "حالة العينة", "Sample status"), T(lang, "العدد", "Count")]}
            rows={[...byStatus.entries()].map(([k, v]) => [k, String(v)])}
            empty={T(lang, "لا توجد عينات ضمن نطاقك.", "No samples are within your scope.")} />
          <p>{T(lang, "إجمالي الإسنادات", "Total assignments")}: {rowsOf(a).length}</p>
        </>
      )}
    </Frame>
  );
}
