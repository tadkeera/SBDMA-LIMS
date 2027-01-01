// PG-REV-TECH (M11, 4C-1, DEC-87). Technical review of one sample. Decisions open the signature page (PG-REV-SIGN).
// Viewers (LAB_DIRECTOR, AUDITOR) see the state without action links. Self-review and other refusals come from the server.
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import ReviewBody from "@/components/w4/ReviewBody";
import { type QueueRow, type SampleReview, type ReviewResult, UUID_RE, signHref, stageLabel } from "@/lib/w4/review";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/rev/tech");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sample = sp.sample && UUID_RE.test(sp.sample) ? sp.sample : null;
  if (!sample) {
    const q = await apiGet<QueueRow[]>("/api/v1/wf4/review/queue");
    const rows = q.ok ? q.data.filter((r) => r.stage === "TECH") : [];
    return (
      <Frame g={g}>
        <h1>{T(lang, "المراجعة الفنية", "Technical review")}</h1>
        {!q.ok ? <ErrorState text={T(lang, `تعذر تحميل القائمة. (${q.code})`, `Could not load the list. (${q.code})`)} /> : (
          <Table head={[T(lang, "رقم العينة", "Sample no."), T(lang, "المرحلة", "Stage"), T(lang, "فتح", "Open")]}
            rows={rows.map((r) => [r.sample_no, stageLabel(lang, r.stage), <Link key={r.sample_id} href={`/${lang}/rev/tech?sample=${r.sample_id}`}>{T(lang, "فتح", "Open")}</Link>])}
            empty={T(lang, "لا توجد عينات بانتظار المراجعة الفنية.", "No samples are waiting for technical review.")} />
        )}
      </Frame>
    );
  }
  const r = await apiGet<SampleReview>(`/api/v1/wf4/samples/${sample}/review`);
  const isTech = hasRole(user, "TECH_REVIEWER");
  const canSign = isTech && r.ok && r.data.sample.status === "Under_Technical_Review";
  return (
    <Frame g={g}>
      <h1>{T(lang, "المراجعة الفنية", "Technical review")}</h1>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل العينة. (${r.code})`, `Could not load the sample. (${r.code})`)} /> : (
        <ReviewBody lang={lang} review={r.data} action={(res: ReviewResult) =>
          !canSign ? <span className="muted">{T(lang, "للعرض فقط", "View only")}</span> : (
            <span>
              <Link href={signHref(lang, sample, res.result_id, "TECHNICAL", "APPROVED_TECH")}>{T(lang, "اعتماد فني", "Approve (technical)")}</Link>
              {" · "}
              <Link href={signHref(lang, sample, res.result_id, "TECHNICAL", "RETURNED")}>{T(lang, "إعادة للاختبار", "Return to testing")}</Link>
              {res.created_by_me && <span className="hint small muted"> {T(lang, "(نتيجتك: الخادم يرفض المراجعة الذاتية)", "(your own result: the server refuses self-review)")}</span>}
            </span>
          )} />
      )}
      {r.ok && r.data.results.length === 0 && <Empty text={T(lang, "لا توجد نتائج.", "No results.")} />}
    </Frame>
  );
}
