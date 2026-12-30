import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-RES-CAL-SCHED (M07). Shows the latest calibration per instrument and the days to the next due date. Overdue instruments are flagged.
// Managing the schedule (planned dates, reminders) needs a schedule model that does not exist yet (GAP-2C3-CAL-SCHEDULE).
export default async function CalSchedPage() {
  const g = await guard("/res/cal-sched");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const [c, i] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/calibrations"), apiGet<Record<string, unknown>[]>("/api/v1/instruments")]);
  const latest = new Map<string, Record<string, unknown>>();
  for (const x of rowsOf(c)) {
    const cur = latest.get(String(x.instrument_id));
    if (!cur || String(x.performed_at) > String(cur.performed_at)) latest.set(String(x.instrument_id), x);
  }
  const now = Date.now();
  const err = !c.ok ? c : !i.ok ? i : null;
  return (
    <Frame g={g}>
      {err ? <ErrorState text={T(lang, `تعذر تحميل الجدول (${err.code}).`, `Could not load the schedule (${err.code}).`)} /> : (
        <Table head={[T(lang, "الجهاز", "Instrument"), T(lang, "آخر معايرة", "Last calibration"), T(lang, "الاستحقاق", "Due"), T(lang, "الأيام المتبقية", "Days left"), T(lang, "الحالة", "Status")]}
          rows={rowsOf(i).map((x) => {
            const last = latest.get(String(x.id));
            const due = last ? new Date(String(last.due_at)).getTime() : null;
            const days = due === null ? null : Math.floor((due - now) / 86400000);
            return [
              <Link key="a" href={`/${lang}/res/profile?id=${String(x.id)}`}><code dir="ltr">{String(x.asset_code)}</code></Link>,
              last ? fmtDate(String(last.performed_at), lang) : "—",
              last ? fmtDate(String(last.due_at), lang) : "—",
              days === null ? "—" : String(days),
              days === null ? <Badge key="s" tone="bad">{T(lang, "لا معايرة", "No calibration")}</Badge>
                : days < 0 ? <Badge key="s" tone="bad">{T(lang, "متأخرة", "Overdue")}</Badge>
                : days <= 30 ? <Badge key="s" tone="warn">{T(lang, "قريبة", "Due soon")}</Badge>
                : <Badge key="s" tone="ok">{T(lang, "سارية", "Current")}</Badge>,
            ];
          })}
          empty={T(lang, "لا توجد أجهزة.", "No instruments.")} />
      )}
      <p className="small muted">{T(lang, "إدارة الجدول والتذكيرات غير متاحة بعد (GAP-2C3-CAL-SCHEDULE). تُحسب الحالة من آخر معايرة مسجلة.", "Managing the schedule and reminders is not available yet (GAP-2C3-CAL-SCHEDULE). Status is computed from the last recorded calibration.")}</p>
    </Frame>
  );
}
