// PG-QLT-QA-REVIEW (M06, 3C-2). Lists samples under QA review. Read-only: the review decision action is not built in 3C-2 (deferred).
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
  const g = await guard("/qlt/qa-review");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const samples = await apiGet<SampleLite[]>("/api/v1/samples");
  const rows = samples.ok ? samples.data.filter((s) => s.status === "Under_QA_Review") : [];
  return (
    <Frame g={g}>
      <p role="note" className="card">{T(lang, "عرض فقط: قرار مراجعة ضمان الجودة على العينة غير مبني في 3C-2 (مؤجَّل).", "Read-only: the QA review decision on a sample is not built in 3C-2 (deferred).")}</p>
      {!samples.ok ? <ErrorState text={errText(lang, T(lang, "العينات", "the samples"), samples.code)} /> : (
        <Table
          head={[T(lang, "رقم العينة", "Sample no."), T(lang, "الحالة", "Status")]}
          rows={rows.map((s) => [s.sample_no, capaLabel(s.status)])}
          empty={T(lang, "لا توجد عينات بانتظار مراجعة ضمان الجودة.", "No samples are waiting for QA review.")} />
      )}
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
