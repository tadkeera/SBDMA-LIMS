import { apiGet, asQuery } from "@/lib/w1/serverApi";
import { guard, T } from "@/lib/w1/core";
import { Frame, Kpi, Section, Std21, Table, ErrorState } from "@/lib/w1/ui";
import { countBy } from "@/lib/w1/aggregate";

// PG-DASH-OOS. Overview of OOS cases, quality events, deviations and CAPA. No requester or manufacturer identity is shown (BR-15).
export default async function OosPage() {
  const g = await guard("/dash/oos");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  // 3C-2: reads go through /api/v1 (GAP-3A-DIRECT-SELECT closed by migration 0035).
  const [oos, qe, dev, capa] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/wf3/oos").then(asQuery),
    apiGet<{ type: string; status: string; severity: string }[]>("/api/v1/wf3/quality-events").then(asQuery),
    apiGet<{ status: string; severity: string }[]>("/api/v1/wf3/deviations").then(asQuery),
    apiGet<{ status: string; due_date: string | null }[]>("/api/v1/wf3/capa").then(asQuery),
  ]);
  const err = oos.error || qe.error || dev.error || capa.error;
  const oosRows = (oos.data ?? []) as Record<string, unknown>[];
  const byPhase = countBy(oosRows, "phase");
  const byCause = countBy(oosRows, "root_cause");
  const qeOpen = ((qe.data ?? []) as { status: string }[]).filter((r) => !["Closed", "Cancelled"].includes(r.status)).length;
  return (
    <Frame g={g}>
      <Std21 lang={lang} source="oos_cases, quality_events, deviations, capa_actions" />
      {err && <ErrorState text={T(lang, "تعذر تحميل بعض البيانات. رمز التتبع مسجّل.", "Some data could not be loaded. The error is logged.")} />}
      <div className="grid">
        <Kpi label={T(lang, "حالات OOS", "OOS cases")} value={oosRows.length} />
        <Kpi label={T(lang, "أحداث الجودة المفتوحة", "Open quality events")} value={qeOpen} />
        <Kpi label={T(lang, "الانحرافات", "Deviations")} value={(dev.data ?? []).length} />
        <Kpi label={T(lang, "إجراءات CAPA", "CAPA actions")} value={(capa.data ?? []).length} />
      </div>
      <Section title={T(lang, "حسب المرحلة", "By phase")}>
        <Table head={[T(lang, "المرحلة", "Phase"), T(lang, "العدد", "Count")]} rows={Object.entries(byPhase)} empty={T(lang, "لا توجد حالات OOS أو انحرافات مسجلة ضمن الفترة.", "No OOS cases or deviations recorded in the period.")} />
      </Section>
      <Section title={T(lang, "حسب السبب الجذري", "By root cause")}>
        <Table head={[T(lang, "السبب", "Cause"), T(lang, "العدد", "Count")]} rows={Object.entries(byCause)} empty={T(lang, "لا توجد أسباب جذرية مسجلة بعد.", "No root causes recorded yet.")} />
      </Section>
    </Frame>
  );
}
