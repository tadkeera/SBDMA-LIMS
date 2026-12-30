import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-SCHEDULE (M05). Shows current assignments. Scheduling and priority changes need a schedule model that does not exist yet (GAP-2C3-SCHEDULE).
// ANALYST sees only their own assignments (database rule).
export default async function SchedulePage() {
  const g = await guard("/tst/schedule");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/test-assignments");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الجدول (${r.code}).`, `Could not load the schedule (${r.code}).`)} /> : (
        <Table head={[T(lang, "العينة", "Sample"), T(lang, "الفحص", "Test"), T(lang, "المحلل", "Analyst"), T(lang, "أُسند في", "Assigned at")]}
          rows={rowsOf(r).map((a) => [String(a.sample_id).slice(0, 8), String(a.test_id).slice(0, 8), String(a.analyst_id).slice(0, 8), String(a.created_at ?? "").slice(0, 16).replace("T", " ")])}
          empty={T(lang, "لا توجد إسنادات مجدولة.", "No scheduled assignments.")} />
      )}
      <Section title={T(lang, "الجدولة والأولويات", "Scheduling and priorities")}>
        <p className="small muted">{T(lang, "جدولة الفحوصات وتغيير أولوياتها غير متاحين بعد: لا يوجد نموذج جدولة في قاعدة البيانات (GAP-2C3-SCHEDULE).", "Scheduling tests and changing their priorities are not available yet: there is no schedule model in the database (GAP-2C3-SCHEDULE).")}</p>
      </Section>
    </Frame>
  );
}
