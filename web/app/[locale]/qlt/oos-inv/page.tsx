// PG-QLT-OOS-INV (M06, 3C-2). Investigation file for one OOS case. ANALYST is refused by the route guard. Writes go through /api/v1/wf3/oos/{id}/advance and /actions.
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
  const g = await guard("/qlt/oos-inv");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const oosId = sp.oos ?? "";
  if (!UUID_RE.test(oosId)) {
    return <Frame g={g}><Empty text={T(lang, "افتح حالة من سجل OOS أولاً.", "Open a case from the OOS register first.")} /></Frame>;
  }
  const [cases, acts] = await Promise.all([apiGet<OosCase[]>("/api/v1/wf3/oos"), apiGet<InvAction[]>(`/api/v1/wf3/oos/${oosId}/actions`)]);
  const c = cases.ok ? cases.data.find((x) => x.id === oosId) : undefined;
  return (
    <Frame g={g}>
      {!cases.ok ? <ErrorState text={errText(lang, T(lang, "الحالة", "the case"), cases.code)} /> : !c ? <Empty text={T(lang, "الحالة غير موجودة ضمن نطاقك.", "This case is not in your scope.")} /> : (
        <Section title={T(lang, "الحالة", "Case")}>
          <p><code dir="ltr">{short(c.id)}</code> · {T(lang, "المرحلة", "Phase")}: {dashOr(c.phase)} · {T(lang, "السبب الجذري", "Root cause")}: {dashOr(c.root_cause)} · {T(lang, "القرار", "Disposition")}: {dashOr(c.disposition)}</p>
          {isQa && c.phase !== "Closed" && (
            <ApiForm lang={lang} endpoint={`/api/v1/wf3/oos/${oosId}/advance`} submitLabel={T(lang, "تحديث المرحلة", "Update phase")} refreshOnSuccess
              fields={[
                { name: "phase", label: T(lang, "المرحلة الجديدة", "New phase"), type: "select", required: true, options: OOS_PHASES.map((p) => ({ value: p, label: p.replace("_", " ") })) },
                { name: "root_cause", label: T(lang, "السبب الجذري", "Root cause"), type: "textarea" },
                { name: "disposition", label: T(lang, "القرار", "Disposition"), type: "textarea" },
              ]} />
          )}
        </Section>
      )}
      <Section title={T(lang, "إجراءات التحقيق", "Investigation actions")}>
        {!acts.ok ? <ErrorState text={errText(lang, T(lang, "الإجراءات", "the actions"), acts.code)} /> : (
          <Table
            head={[T(lang, "النوع", "Type"), T(lang, "المسؤول", "Owner"), T(lang, "الاستحقاق", "Due"), T(lang, "النتيجة", "Outcome")]}
            rows={acts.data.map((a) => [a.action_type, dashOr(a.owner), dashOr(a.due_date), dashOr(a.outcome)])}
            empty={T(lang, "لا توجد إجراءات بعد.", "No actions yet.")} />
        )}
        {isQa && <ApiForm lang={lang} endpoint={`/api/v1/wf3/oos/${oosId}/actions`} submitLabel={T(lang, "إضافة إجراء", "Add action")} refreshOnSuccess
          fields={[
            { name: "action_type", label: T(lang, "نوع الإجراء", "Action type"), type: "text", required: true },
            { name: "owner", label: T(lang, "المسؤول", "Owner"), type: "text" },
            { name: "due_date", label: T(lang, "تاريخ الاستحقاق", "Due date"), type: "date" },
          ]} />}
      </Section>
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
