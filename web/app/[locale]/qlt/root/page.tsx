// PG-QLT-ROOT (M06, 3C-2). Root cause of one OOS case. The root cause is stored with the phase update (wf_oos_advance).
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
  const g = await guard("/qlt/root");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const oosId = sp.oos ?? "";
  if (!UUID_RE.test(oosId)) {
    return <Frame g={g}><Empty text={T(lang, "افتح حالة من سجل OOS أولاً.", "Open a case from the OOS register first.")} /></Frame>;
  }
  const cases = await apiGet<OosCase[]>("/api/v1/wf3/oos");
  const c = cases.ok ? cases.data.find((x) => x.id === oosId) : undefined;
  return (
    <Frame g={g}>
      {!cases.ok ? <ErrorState text={errText(lang, T(lang, "الحالة", "the case"), cases.code)} /> : !c ? <Empty text={T(lang, "الحالة غير موجودة ضمن نطاقك.", "This case is not in your scope.")} /> : (
        <Section title={T(lang, "السبب الجذري", "Root cause")}>
          <p>{T(lang, "الحالي", "Current")}: {dashOr(c.root_cause)}</p>
          {isQa && c.phase !== "Closed" && (
            <ApiForm lang={lang} endpoint={`/api/v1/wf3/oos/${oosId}/advance`} submitLabel={T(lang, "حفظ السبب الجذري", "Save root cause")} refreshOnSuccess
              fields={[
                { name: "phase", label: T(lang, "المرحلة", "Phase"), type: "select", required: true, options: [{ value: "Phase_II", label: "Phase II" }] },
                { name: "root_cause", label: T(lang, "السبب الجذري", "Root cause"), type: "textarea", required: true },
              ]} />
          )}
          {!isQa && <Empty text={T(lang, "عرض فقط لدورك.", "View only for your role.")} />}
        </Section>
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
