// PG-QLT-QC (M06, 3C-2). Read-only: QC recording has no DB write function yet (GAP-3C3-QC-WRITE stays open).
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
  const g = await guard("/qlt/qc");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const run = sp.run ?? "";
  const qc = UUID_RE.test(run) ? await apiGet<QcRunRow[]>(`/api/v1/wf3/runs/${run}/qc`) : null;
  return (
    <Frame g={g}>
      <p role="note" className="card">{T(lang, "عرض فقط: تسجيل نتائج ضبط الجودة من الواجهة مؤجَّل (GAP-3C3-QC-WRITE).", "Read-only: recording QC results from this screen is deferred (GAP-3C3-QC-WRITE).")}</p>
      <form method="get" className="card">
        <label>{T(lang, "معرّف التشغيل (run)", "Run ID")} <input name="run" defaultValue={run} dir="ltr" required /></label>{" "}
        <button type="submit">{T(lang, "عرض", "Show")}</button>
      </form>
      {!qc && <Empty text={T(lang, "أدخل معرّف تشغيل لعرض تشغيلات ضبط الجودة الخاصة به.", "Enter a run ID to show its QC runs.")} />}
      {qc && (!qc.ok ? <ErrorState text={errText(lang, T(lang, "تشغيلات QC", "the QC runs"), qc.code)} /> : (
        <Table
          head={[T(lang, "النوع", "QC type"), T(lang, "الدفعة الضابطة", "Control lot"), T(lang, "النتيجة", "Outcome"), T(lang, "المراجع", "Reviewer")]}
          rows={qc.data.map((r) => [dashOr(r.qc_type), dashOr(r.control_lot_id), dashOr(r.outcome), dashOr(r.reviewer)])}
          empty={T(lang, "لا توجد تشغيلات QC لهذا التشغيل.", "No QC runs for this run.")} />
      ))}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
