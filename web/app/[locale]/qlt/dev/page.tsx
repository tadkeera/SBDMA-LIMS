// PG-QLT-DEV (M06, 3C-2). Deviation register. QA creates deviations through POST /api/v1/wf3/deviations (wf_create_deviation). Analysts see only what the RPC returns.
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr, UUID_RE } from "@/lib/w1/les";
import { capaLabel, QLT_NOTE, CAPA_STATUSES, CAPA_EFF_STATUSES, OOS_PHASES, type OosCase, type InvAction, type CapaAction, type QualityEvent, type CalcVersion, type DeviationRow, type SampleLite, type QcRunRow } from "@/lib/w1/qlt";

const errText = (lang: "ar" | "en", what: string, code: string) =>
  T(lang, `تعذر تحميل ${what}. (${code})`, `Could not load ${what}. (${code})`);
const statusOpts = (vals: readonly string[]) => vals.map((v) => ({ value: v, label: capaLabel(v) }));

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/qlt/dev");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const [dev, qe] = await Promise.all([apiGet<DeviationRow[]>("/api/v1/wf3/deviations"), isQa ? apiGet<QualityEvent[]>("/api/v1/wf3/quality-events") : Promise.resolve(null)]);
  return (
    <Frame g={g}>
      <Section title={T(lang, "الانحرافات", "Deviations")}>
        {!dev.ok ? <ErrorState text={errText(lang, T(lang, "الانحرافات", "the deviations"), dev.code)} /> : (
          <Table
            head={[T(lang, "المعرّف", "ID"), T(lang, "الوصف", "Description"), T(lang, "الشدة", "Severity"), T(lang, "الحالة", "Status"), T(lang, "سُجّل", "Recorded")]}
            rows={dev.data.map((d) => [<code key="i" dir="ltr">{short(d.id)}</code>, d.description, dashOr(d.severity), dashOr(d.status), <span key="t" dir="ltr">{d.created_at}</span>])}
            empty={T(lang, "لا توجد انحرافات ضمن نطاقك.", "No deviations in your scope.")} />
        )}
      </Section>
      {isQa && qe && qe.ok && (
        <Section title={T(lang, "تسجيل انحراف", "Record a deviation")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/deviations" submitLabel={T(lang, "تسجيل الانحراف", "Record deviation")} refreshOnSuccess
            fields={[
              { name: "quality_event_id", label: T(lang, "حدث الجودة", "Quality event"), type: "select", required: true, options: qe.data.map((q) => ({ value: q.id, label: `${q.type} · ${short(q.id)}` })) },
              { name: "description", label: T(lang, "الوصف", "Description"), type: "textarea", required: true, minLength: 2 },
              { name: "severity", label: T(lang, "الشدة", "Severity"), type: "text", required: true, hint: T(lang, "نص حر حتى يعتمد المختبر قائمة الشدة", "Free text until the lab confirms the severity list") },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
