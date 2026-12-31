// PG-QLT-ACTIONS (M06, 3C-2). Investigation actions of one OOS case. Read-only here; actions are added on the investigation file.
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
  const g = await guard("/qlt/actions");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const oosId = sp.oos ?? "";
  if (!UUID_RE.test(oosId)) {
    return <Frame g={g}><Empty text={T(lang, "اختر حالة من سجل OOS لعرض إجراءاتها.", "Choose a case from the OOS register to see its actions.")} /></Frame>;
  }
  const acts = await apiGet<InvAction[]>(`/api/v1/wf3/oos/${oosId}/actions`);
  return (
    <Frame g={g}>
      <p><Link href={`/qlt/oos-inv?oos=${oosId}`}>{T(lang, "فتح ملف التحقيق", "Open investigation file")}</Link></p>
      {!acts.ok ? <ErrorState text={errText(lang, T(lang, "الإجراءات", "the actions"), acts.code)} /> : (
        <Table
          head={[T(lang, "النوع", "Type"), T(lang, "المسؤول", "Owner"), T(lang, "الاستحقاق", "Due"), T(lang, "النتيجة", "Outcome"), T(lang, "سُجّل", "Recorded")]}
          rows={acts.data.map((a) => [a.action_type, dashOr(a.owner), dashOr(a.due_date), dashOr(a.outcome), <span key="t" dir="ltr">{a.created_at}</span>])}
          empty={T(lang, "لا توجد إجراءات لهذه الحالة.", "No actions for this case.")} />
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
