// PG-QLT-CAPA-EFF (M06, 3C-2). Effectiveness checks. QA decides Effective_Closed or Ineffective from Pending_Verification (wf_set_capa_status).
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
  const g = await guard("/qlt/capa-eff");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const capa = await apiGet<CapaAction[]>("/api/v1/wf3/capa");
  const rows = capa.ok ? capa.data.filter((c) => (CAPA_EFF_STATUSES as readonly string[]).includes(c.status ?? "")) : [];
  return (
    <Frame g={g}>
      {!capa.ok ? <ErrorState text={errText(lang, "CAPA", capa.code)} /> : (
        <Table
          head={[T(lang, "المعرّف", "ID"), T(lang, "الإجراء", "Action"), T(lang, "الحالة", "Status"), isQa ? T(lang, "قرار الفعالية", "Effectiveness decision") : ""]}
          rows={rows.map((c) => [
            <code key="i" dir="ltr">{short(c.id)}</code>, c.action, capaLabel(c.status),
            isQa && c.status === "Pending_Verification" ? <ApiForm key="f" lang={lang} endpoint={`/api/v1/wf3/capa/${c.id}/status`} submitLabel={T(lang, "تسجيل القرار", "Record decision")} refreshOnSuccess
              fields={[{ name: "status", label: T(lang, "القرار", "Decision"), type: "select", required: true, options: statusOpts(["Effective_Closed", "Ineffective"]) },
                       { name: "reason", label: T(lang, "السبب", "Reason"), type: "text", required: true }]} /> : null,
          ])}
          empty={T(lang, "لا توجد إجراءات بانتظار التحقق من الفعالية.", "No CAPA actions awaiting an effectiveness check.")} />
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
