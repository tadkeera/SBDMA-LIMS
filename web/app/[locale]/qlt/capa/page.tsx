// PG-QLT-CAPA (M06, 3C-2). CAPA register. QA creates CAPA and sets status (wf_create_capa, wf_set_capa_status). Owners see their own through the RPC.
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
  const g = await guard("/qlt/capa");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const [capa, dev] = await Promise.all([apiGet<CapaAction[]>("/api/v1/wf3/capa"), isQa ? apiGet<DeviationRow[]>("/api/v1/wf3/deviations") : Promise.resolve(null)]);
  return (
    <Frame g={g}>
      <Section title={T(lang, "إجراءات CAPA", "CAPA actions")}>
        {!capa.ok ? <ErrorState text={errText(lang, "CAPA", capa.code)} /> : (
          <Table
            head={[T(lang, "المعرّف", "ID"), T(lang, "الإجراء", "Action"), T(lang, "الاستحقاق", "Due"), T(lang, "الحالة", "Status"), isQa ? T(lang, "تغيير الحالة", "Change status") : ""]}
            rows={capa.data.map((c) => [
              <code key="i" dir="ltr">{short(c.id)}</code>, c.action, dashOr(c.due_date), capaLabel(c.status),
              isQa ? <ApiForm key="f" lang={lang} endpoint={`/api/v1/wf3/capa/${c.id}/status`} submitLabel={T(lang, "تحديث", "Update")} refreshOnSuccess
                fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true, options: statusOpts(CAPA_STATUSES) },
                         { name: "reason", label: T(lang, "السبب", "Reason"), type: "text" }]} /> : null,
            ])}
            empty={T(lang, "لا توجد إجراءات CAPA ضمن نطاقك.", "No CAPA actions in your scope.")} />
        )}
      </Section>
      {isQa && dev && dev.ok && (
        <Section title={T(lang, "إنشاء CAPA", "Create CAPA")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/capa" submitLabel={T(lang, "إنشاء", "Create")} refreshOnSuccess
            fields={[
              { name: "deviation_id", label: T(lang, "الانحراف", "Deviation"), type: "select", required: true, options: dev.data.map((d) => ({ value: d.id, label: `${short(d.id)} · ${d.description.slice(0, 40)}` })) },
              { name: "action", label: T(lang, "الإجراء", "Action"), type: "textarea", required: true },
              { name: "owner_id", label: T(lang, "معرّف المسؤول (UUID)", "Owner ID (UUID)"), type: "text", required: true, dir: "ltr" },
              { name: "due_date", label: T(lang, "تاريخ الاستحقاق", "Due date"), type: "date", required: true },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
