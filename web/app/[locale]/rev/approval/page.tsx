// PG-REV-APPROVAL (M11, 4C-1, DEC-87). Final approval list. Final approval needs QA approval on every result (DB rule).
// While an OOS case is open on the sample, approval is blocked here (AT-07) and the server refuses it too (OOS_OPEN).
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import ReviewBody from "@/components/w4/ReviewBody";
import { type QueueRow, type SampleReview, type ReviewResult, UUID_RE, signHref, stageLabel } from "@/lib/w4/review";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/rev/approval");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sample = sp.sample && UUID_RE.test(sp.sample) ? sp.sample : null;
  if (!sample) {
    const q = await apiGet<QueueRow[]>("/api/v1/wf4/review/queue");
    const rows = q.ok ? q.data.filter((r) => r.stage === "APPROVAL") : [];
    return (
      <Frame g={g}>
        <h1>{T(lang, "قائمة الاعتماد", "Approval list")}</h1>
        {!q.ok ? <ErrorState text={T(lang, `تعذر تحميل القائمة. (${q.code})`, `Could not load the list. (${q.code})`)} /> : (
          <Table head={[T(lang, "رقم العينة", "Sample no."), T(lang, "المرحلة", "Stage"), T(lang, "OOS مفتوح", "Open OOS"), T(lang, "فتح", "Open")]}
            rows={rows.map((r) => [r.sample_no, stageLabel(lang, r.stage), r.open_oos ? T(lang, "نعم — الاعتماد محجوب", "Yes — approval blocked") : T(lang, "لا", "No"),
              <Link key={r.sample_id} href={`/${lang}/rev/approval?sample=${r.sample_id}`}>{T(lang, "فتح", "Open")}</Link>])}
            empty={T(lang, "لا توجد عينات بانتظار الاعتماد النهائي.", "No samples are waiting for final approval.")} />
        )}
      </Frame>
    );
  }
  const r = await apiGet<SampleReview>(`/api/v1/wf4/samples/${sample}/review`);
  const isApprover = hasRole(user, "AUTH_APPROVER");
  const blocked = r.ok && r.data.sample.open_oos;
  const canSign = isApprover && r.ok && r.data.sample.status === "Under_QA_Review" && !blocked;
  return (
    <Frame g={g}>
      <h1>{T(lang, "قائمة الاعتماد", "Approval list")}</h1>
      {blocked && <p role="alert" className="card">{T(lang, "الاعتماد محجوب: توجد حالة OOS مفتوحة على هذه العينة (AT-07).", "Approval is blocked: this sample has an open OOS case (AT-07).")}</p>}
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل العينة. (${r.code})`, `Could not load the sample. (${r.code})`)} /> : (
        <ReviewBody lang={lang} review={r.data} action={(res: ReviewResult) =>
          !canSign || !res.approved_qa || res.approved_final ? <span className="muted">{res.approved_final ? T(lang, "مقفل (معتمد)", "Locked (approved)") : T(lang, "للعرض فقط", "View only")}</span> : (
            <span>
              <Link href={signHref(lang, sample, res.result_id, "FINAL", "APPROVED_FINAL")}>{T(lang, "اعتماد نهائي", "Approve (final)")}</Link>
              {" · "}
              <Link href={signHref(lang, sample, res.result_id, "FINAL", "RETURNED")}>{T(lang, "إعادة للاختبار", "Return to testing")}</Link>
            </span>
          )} />
      )}
      {r.ok && r.data.results.length === 0 && <Empty text={T(lang, "لا توجد نتائج.", "No results.")} />}
    </Frame>
  );
}
