import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Std21, Table, ErrorState, Badge } from "@/lib/w1/ui";
import { isStale } from "@/lib/w1/aggregate";
import { fmtDateTime } from "@/lib/w1/format";

// PG-DASH-WORKLOAD. Analyst capacity, resource utilisation and bottlenecks. Stale snapshots are flagged (AT-23).
export default async function WorkloadPage() {
  const g = await guard("/dash/workload");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [cap, res, bn] = await Promise.all([
    supa.from("analyst_capacity_snapshots").select("analyst_id, available_minutes, assigned_minutes, captured_at").order("captured_at", { ascending: false }).limit(200),
    supa.from("resource_status_snapshots").select("resource_type, resource_id, status, utilization_pct, captured_at").order("captured_at", { ascending: false }).limit(200),
    supa.from("bottleneck_observations").select("workflow_id, queue_age, queue_size, observed_at").order("observed_at", { ascending: false }).limit(100),
  ]);
  const err = cap.error || res.error || bn.error;
  const capRows = (cap.data ?? []) as { analyst_id: string; available_minutes: number; assigned_minutes: number; captured_at: string }[];
  const resRows = (res.data ?? []) as { resource_type: string; resource_id: string; status: string; utilization_pct: number | null; captured_at: string }[];
  // AT-22: stopped or calibration-expired instruments do not count toward available capacity.
  const available = resRows.filter((r) => !["Stopped", "Expired", "Out_of_Service"].includes(r.status));
  return (
    <Frame g={g}>
      <Std21 lang={lang} source="analyst_capacity_snapshots, resource_status_snapshots, bottleneck_observations" />
      {err && <ErrorState text={T(lang, "تعذر تحميل بيانات الأعباء. رمز التتبع مسجّل.", "Could not load workload data. The error is logged.")} />}
      <Section title={T(lang, "سعة المحللين", "Analyst capacity")}>
        <Table
          head={[T(lang, "المحلل", "Analyst"), T(lang, "المتاح (دقيقة)", "Available (min)"), T(lang, "المسند (دقيقة)", "Assigned (min)"), T(lang, "وقت اللقطة", "Snapshot"), T(lang, "الحداثة", "Freshness")]}
          rows={capRows.map((c) => [
            <code key="a" dir="ltr">{c.analyst_id.slice(0, 8)}</code>, c.available_minutes, c.assigned_minutes, fmtDateTime(c.captured_at, lang),
            isStale(c.captured_at) ? <Badge key="s" tone="warn">{T(lang, "قديمة", "stale")}</Badge> : <Badge key="s" tone="ok">{T(lang, "محدثة", "current")}</Badge>,
          ])}
          empty={T(lang, "لا توجد لقطات سعة للمحللين ضمن الفترة.", "No analyst capacity snapshots in the period.")}
        />
      </Section>
      <Section title={T(lang, "استغلال الموارد (بدون الأجهزة المتوقفة أو منتهية المعايرة)", "Resource use (excluding stopped or calibration-expired)")}>
        <Table
          head={[T(lang, "النوع", "Type"), T(lang, "المعرّف", "ID"), T(lang, "الحالة", "Status"), T(lang, "الاستغلال", "Use"), T(lang, "وقت اللقطة", "Snapshot")]}
          rows={available.map((r) => [
            r.resource_type, <code key="i" dir="ltr">{r.resource_id.slice(0, 8)}</code>, r.status,
            r.utilization_pct === null ? "—" : `${r.utilization_pct}%`, fmtDateTime(r.captured_at, lang),
          ])}
          empty={T(lang, "لا توجد لقطات موارد.", "No resource snapshots.")}
        />
      </Section>
      <Section title={T(lang, "نقاط الاختناق", "Bottlenecks")}>
        <Table
          head={[T(lang, "سير العمل", "Workflow"), T(lang, "عمر الطابور", "Queue age"), T(lang, "حجم الطابور", "Queue size"), T(lang, "وقت الرصد", "Observed")]}
          rows={((bn.data ?? []) as { workflow_id: string; queue_age: number; queue_size: number; observed_at: string }[]).map((b) => [
            <code key="w" dir="ltr">{b.workflow_id.slice(0, 8)}</code>, b.queue_age, b.queue_size, fmtDateTime(b.observed_at, lang),
          ])}
          empty={T(lang, "لا توجد نقاط اختناق مرصودة.", "No bottlenecks observed.")}
        />
      </Section>
    </Frame>
  );
}
