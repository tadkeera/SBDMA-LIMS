import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Kpi, Section, Std21, Table, ErrorState } from "@/lib/w1/ui";
import { countBy } from "@/lib/w1/aggregate";

// PG-DASH-OOS. Overview of OOS cases, quality events, deviations and CAPA. No requester or manufacturer identity is shown (BR-15).
export default async function OosPage() {
  const g = await guard("/dash/oos");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [oos, qe, dev, capa] = await Promise.all([
    supa.from("oos_cases").select("phase, root_cause, disposition").limit(5000),
    supa.from("quality_events").select("type, status, severity").limit(5000),
    supa.from("deviations").select("status, severity").limit(5000),
    supa.from("capa_actions").select("status, due_date").limit(5000),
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
