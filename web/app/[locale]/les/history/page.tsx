import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty, Badge } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, dashOr, UUID_RE, type Run, type ResultRow } from "@/lib/w1/les";

// PG-LES-HISTORY (M10, Station 3C-3). Every run, including retests, is kept (nothing is deleted). AT-08: original run #1 stays visible.
export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ assignment?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/history");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const asg = sp.assignment ?? "";
  if (!UUID_RE.test(asg)) {
    return <Frame g={g}><Empty text={T(lang, "اختر مهمة من «مهامي اليومية» أولاً.", "Choose a task from My tasks first.")} /></Frame>;
  }
  const runs = await apiGet<Run[]>(`/api/v1/wf3/runs?assignment_id=${asg}`);
  const perRun = runs.ok
    ? await Promise.all(runs.data.map(async (r) => ({ run: r, results: await apiGet<ResultRow[]>(`/api/v1/wf3/runs/${r.id}/results`) })))
    : [];
  return (
    <Frame g={g}>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      {!runs.ok ? <ErrorState text={LES_ERR(lang, T(lang, "السجل", "the history"), runs.code)} /> : (
        <Table
          head={[T(lang, "التشغيل", "Run"), T(lang, "النوع", "Kind"), T(lang, "الحالة", "Status"), T(lang, "السبب", "Reason"),
            T(lang, "القيم", "Values"), ""]}
          rows={perRun.map(({ run: r, results }) => [
            <code key="n" dir="ltr">#{r.run_no}</code>,
            r.retest_of_run_id ? <Badge key="k" tone="warn">{T(lang, "إعادة اختبار", "Retest")}</Badge> : T(lang, "أصلي", "Original"),
            dashOr(r.status),
            dashOr(r.retest_reason),
            results.ok
              ? <span key="v" dir="ltr">{results.data.map((x) => x.result_display_value ?? String(x.value_numeric ?? x.value_text ?? "—")).join(" · ") || "—"}</span>
              : <ErrorState key="e" text={LES_ERR(lang, T(lang, "النتائج", "the results"), results.code)} />,
            <Link key="l" href={`/les/results?run=${r.id}&assignment=${asg}`}>{T(lang, "فتح النتائج", "Open results")}</Link>,
          ])}
          empty={T(lang, "لا يوجد سجل تشغيلات لهذه المهمة.", "No run history for this task.")} />
      )}
    </Frame>
  );
}
