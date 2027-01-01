import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Std21 } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-RES-USAGE (M19, Station 6C-1). Snapshots and alerts come from /api/v1/wf6/resources.
// Acknowledge an alert: INSTRUMENT_OFFICER, DEPT_MANAGER, LAB_DIRECTOR, QA_OFFICER (AUDITOR is read-only).
export default async function ResUsagePage() {
  const g = await guard("/res/usage");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const [snap, alerts] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/resources/snapshots"),
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/resources/alerts"),
  ]);
  const canAck = hasRole(user, "INSTRUMENT_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER");
  return (
    <Frame g={g}>
      <Std21 lang={lang} source="resource_status_snapshots" />
      <Section title={T(lang, "لقطات الموارد", "Resource snapshots")}>
        {!snap.ok ? <ErrorState text={T(lang, `تعذر تحميل اللقطات (${snap.code}).`, `Could not load snapshots (${snap.code}).`)} /> : (
          <Table
            head={[T(lang, "النوع", "Type"), T(lang, "المعرّف", "Resource"), T(lang, "الحالة", "Status"), T(lang, "نسبة الاستغلال %", "Utilisation %"), T(lang, "وقت اللقطة (UTC)", "Captured (UTC)")]}
            rows={rowsOf(snap).map((x) => [String(x.resource_type), <code key="r" dir="ltr">{String(x.resource_id)}</code>, String(x.status), String(x.utilization_pct ?? "—"), String(x.captured_at ?? "—")])}
            empty={T(lang, "لا توجد لقطات.", "No snapshots.")}
          />
        )}
      </Section>
      <Section title={T(lang, "تنبيهات الموارد", "Resource alerts")}>
        {!alerts.ok ? <ErrorState text={T(lang, `تعذر تحميل التنبيهات (${alerts.code}).`, `Could not load alerts (${alerts.code}).`)} /> : (
          <Table
            head={[T(lang, "معرّف التنبيه", "Alert id"), T(lang, "النوع", "Type"), T(lang, "الخطورة", "Severity"), T(lang, "الحالة", "Status"), T(lang, "وقت التوليد", "Generated")]}
            rows={rowsOf(alerts).map((x) => [<code key="a" dir="ltr">{String(x.id)}</code>, String(x.alert_type), String(x.severity), String(x.status), String(x.generated_at ?? "—")])}
            empty={T(lang, "لا توجد تنبيهات.", "No alerts.")}
          />
        )}
      </Section>
      {canAck && (
        <Section title={T(lang, "الإقرار بتنبيه", "Acknowledge an alert")}>
          <ActionPanel lang={lang} title={T(lang, "إقرار", "Acknowledge")} endpoint="/api/v1/wf6/resources/alerts/{id}/acknowledge" pathParam={{ label: T(lang, "معرّف التنبيه", "Alert id"), placeholder: "uuid" }} submitLabel={T(lang, "إقرار بالتنبيه", "Acknowledge alert")} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C1-05" ar="لا توجد في 6B قراءة لطوابير الاختناق (bottleneck_observations) ولا تصدير التقرير؛ لا تُعرض نسبة الاستغلال المجمعة." en="6B has no read for bottleneck observations and no report export; aggregated utilisation is not shown." />
    </Frame>
  );
}
