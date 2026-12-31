import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiGet, asQuery } from "@/lib/w1/serverApi";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Kpi, Section, Std21, Table, ErrorState, Badge } from "@/lib/w1/ui";
import { countBy, isStale } from "@/lib/w1/aggregate";
import { fmtDateTime } from "@/lib/w1/format";

// PG-DASH-EXEC. Read-only: no edit or approval from the dashboard (BR-11). Every figure comes from a live read under RLS.
export default async function ExecPage() {
  const g = await guard("/dash/exec");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  // Deviations are read only for roles that the database allows (wf_list_deviations). Other roles see "—", not an error.
  // The database still decides on every request; this list only avoids a read that is refused by design.
  const canDeviations = hasRole(g.user, "DEPT_MANAGER", "QA_OFFICER", "TECH_REVIEWER", "LAB_DIRECTOR", "AUDITOR", "ANALYST");
  const devRead: Promise<{ data: { status: string }[] | null; error: { code: string } | null }> = canDeviations
    ? apiGet<{ status: string }[]>("/api/v1/wf3/deviations").then(asQuery)
    : Promise.resolve({ data: null, error: null });
  const [samples, requests, oos, deviations, certs, instruments, snaps] = await Promise.all([
    supa.from("samples").select("status").limit(5000),
    supa.from("test_requests").select("status").limit(5000),
    apiGet<{ phase: string }[]>("/api/v1/wf3/oos").then(asQuery),
    devRead,
    supa.rpc("wf_coa_status_counts"), // DEC-85: counts via RPC; no direct read of certificates (DEC-67)
    supa.from("instruments").select("status").limit(5000),
    supa.from("resource_status_snapshots").select("utilization_pct, captured_at").order("captured_at", { ascending: false }).limit(200),
  ]);
  const failed = [samples, requests, oos, deviations, certs, instruments, snaps].find((r) => r.error);
  const sCount = countBy((samples.data ?? []) as Record<string, unknown>[], "status");
  const total = (samples.data ?? []).length;
  const accepted = (sCount["Accepted"] ?? 0) + (sCount["Registered"] ?? 0);
  const rejected = sCount["Rejected"] ?? 0;
  const openOos = (oos.data ?? []).filter((r) => r.phase !== "Closed").length;
  const openDev = (deviations.data ?? []).filter((r) => !["Closed", "Cancelled"].includes(String(r.status))).length;
  const devNote = canDeviations ? undefined : T(lang, "غير متاح لدورك", "Not available for your role");
  const snapRows = (snaps.data ?? []) as { utilization_pct: number | null; captured_at: string }[];
  const latest = snapRows[0]?.captured_at ?? null;
  const avgUtil = snapRows.length ? Math.round(snapRows.reduce((a, r) => a + Number(r.utilization_pct ?? 0), 0) / snapRows.length) : null;

  return (
    <Frame g={g}>
      <Std21 lang={lang} source={T(lang, "samples، test_requests، oos_cases، deviations، wf_coa_status_counts، instruments", "samples, test_requests, oos_cases, deviations, wf_coa_status_counts, instruments")} />
      {failed && <ErrorState text={T(lang, "تعذر تحميل بعض المؤشرات. رمز التتبع مسجّل. أعد التحميل.", "Some figures could not be loaded. The error is logged. Reload to retry.")} />}
      <div className="grid">
        <Kpi label={T(lang, "العينات الواردة", "Samples received")} value={total} />
        <Kpi label={T(lang, "المقبولة والمسجّلة", "Accepted and registered")} value={accepted} />
        <Kpi label={T(lang, "المرفوضة", "Rejected")} value={rejected} />
        <Kpi label={T(lang, "طلبات الفحص", "Test requests")} value={(requests.data ?? []).length} />
        <Kpi label={T(lang, "حالات OOS المفتوحة", "Open OOS cases")} value={openOos} />
        <Kpi label={T(lang, "الانحرافات المفتوحة", "Open deviations")} value={canDeviations ? openDev : "—"} note={devNote} />
        <Kpi label={T(lang, "الشهادات الصادرة", "Certificates")} value={Number((certs.data as { total?: number } | null)?.total ?? 0)} note={T(lang, "الملغاة تظهر بحالتها", "Cancelled ones show their status")} />
        <Kpi label={T(lang, "الأجهزة المسجّلة", "Instruments registered")} value={(instruments.data ?? []).length} />
        <Kpi label={T(lang, "متوسط استغلال الموارد", "Average resource use")} value={avgUtil === null ? "—" : `${avgUtil}%`} note={latest ? `${T(lang, "آخر لقطة", "Latest snapshot")}: ${fmtDateTime(latest, lang)}` : undefined} />
      </div>
      <Section title={T(lang, "توزيع حالات العينات", "Sample status distribution")}>
        <Table
          head={[T(lang, "الحالة", "Status"), T(lang, "العدد", "Count")]}
          rows={Object.entries(sCount).map(([k, v]) => [k, v])}
          empty={T(lang, "لا توجد بيانات تشغيلية ضمن الفترة.", "No operational data in this period.")}
        />
      </Section>
      <Section title={T(lang, "ملاحظة المؤشرات", "Indicator note")}>
        <p className="small">
          {T(lang, "زمن الإنجاز (TAT) ونسب SLA لم تُعتمد صيغتها بعد (تنتظر مراجعة المختبر DEC-36)، لذلك لا تُعرض كأرقام. لا تُختلق نسب.", "Turnaround time (TAT) and SLA rates have no approved formula yet (lab review DEC-36), so they are not shown as numbers.")}
        </p>
        <p className="small">{T(lang, "حالة اللقطات:", "Snapshot freshness:")} {isStale(latest) ? <Badge tone="warn">{T(lang, "قديمة أو غير متوفرة", "stale or missing")}</Badge> : <Badge tone="ok">{T(lang, "محدّثة", "current")}</Badge>}</p>
      </Section>
    </Frame>
  );
}
