// PG-QLT-QA-REVIEW (M06, activated in 4C-1, DEC-87 §5). QA_OFFICER decisions on one sample (review_type = QA) and the
// amendment of an approved result (AT-10, QA_OFFICER only, reason at least 15 characters, new version_no).
// Decisions open the signature page (PG-REV-SIGN). The database enforces every rule; the page only shows what is allowed.
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import ReviewBody from "@/components/w4/ReviewBody";
import { type QueueRow, type SampleReview, type ReviewResult, UUID_RE, signHref, stageLabel } from "@/lib/w4/review";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/qlt/qa-review");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const sample = sp.sample && UUID_RE.test(sp.sample) ? sp.sample : null;

  if (!sample) {
    const q = await apiGet<QueueRow[]>("/api/v1/wf4/review/queue");
    const rows = q.ok ? q.data.filter((r) => r.stage === "QA" || r.stage === "APPROVAL") : [];
    return (
      <Frame g={g}>
        <h1>{T(lang, "مراجعة ضمان الجودة", "QA review")}</h1>
        {!q.ok ? <ErrorState text={T(lang, `تعذر تحميل القائمة. (${q.code})`, `Could not load the list. (${q.code})`)} /> : (
          <Table head={[T(lang, "رقم العينة", "Sample no."), T(lang, "المرحلة", "Stage"), T(lang, "فتح", "Open")]}
            rows={rows.map((r) => [r.sample_no, stageLabel(lang, r.stage), <Link key={r.sample_id} href={`/${lang}/qlt/qa-review?sample=${r.sample_id}`}>{T(lang, "فتح", "Open")}</Link>])}
            empty={T(lang, "لا توجد عينات بانتظار مراجعة ضمان الجودة.", "No samples are waiting for QA review.")} />
        )}
      </Frame>
    );
  }

  const r = await apiGet<SampleReview>(`/api/v1/wf4/samples/${sample}/review`);
  const canQa = isQa && r.ok && r.data.sample.status === "Under_QA_Review";
  // One amendment form per page (form ids are unique): the first approved result gets it.
  const amendTarget = r.ok ? r.data.results.find((x) => x.approved_final) : undefined;
  return (
    <Frame g={g}>
      <h1>{T(lang, "مراجعة ضمان الجودة", "QA review")}</h1>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل العينة. (${r.code})`, `Could not load the sample. (${r.code})`)} /> : (
        <>
          <ReviewBody lang={lang} review={r.data} action={(res: ReviewResult) => {
            if (res.approved_final) return <span className="muted">{T(lang, "مقفل (معتمد)", "Locked (approved)")}</span>;
            if (!canQa || res.approved_qa) return <span className="muted">{res.approved_qa ? T(lang, "معتمد من ضمان الجودة", "QA approved") : T(lang, "للعرض فقط", "View only")}</span>;
            return (
              <span>
                <Link href={signHref(lang, sample, res.result_id, "QA", "APPROVED_QA")}>{T(lang, "اعتماد ضمان الجودة", "Approve (QA)")}</Link>
                {" · "}
                <Link href={signHref(lang, sample, res.result_id, "QA", "REJECTED_QA")}>{T(lang, "رفض", "Reject")}</Link>
                {" · "}
                <Link href={signHref(lang, sample, res.result_id, "QA", "RETURNED")}>{T(lang, "إعادة للاختبار", "Return to testing")}</Link>
              </span>
            );
          }} />
          {isQa && amendTarget && (
            <Section title={T(lang, "تعديل نتيجة معتمدة (AT-10)", "Amend an approved result (AT-10)")}>
              <p>{T(lang, "ينشئ التعديل إصداراً جديداً ويحفظ الإصدار السابق. يتطلب سبباً من 15 حرفاً على الأقل وتوقيعاً.", "An amendment creates a new version and keeps the previous one. It needs a reason of at least 15 characters and a signature.")}</p>
              <ApiForm
                lang={lang}
                endpoint={`/api/v1/wf4/results/${amendTarget.result_id}/amend`}
                fields={[
                  { name: "value_numeric", label: T(lang, "القيمة الرقمية الجديدة", "New numeric value"), type: "number", step: "any" },
                  { name: "reason", label: T(lang, "سبب التعديل (15 حرفاً على الأقل)", "Reason for the amendment (at least 15 characters)"), type: "textarea", required: true, minLength: 15 },
                  { name: "password", label: T(lang, "أعد إدخال كلمة المرور للتوقيع", "Re-enter your password to sign"), type: "password", required: true },
                ]}
                submitLabel={T(lang, "تعديل وتوقيع", "Amend and sign")}
                successHref={`/${lang}/qlt/qa-review?sample=${sample}`}
              />
            </Section>
          )}
          {isQa && r.data.results.some((x) => x.approved_final) && r.data.results.filter((x) => x.approved_final).length > 1 && (
            <p role="note" className="card">{T(lang, "التعديل متاح لنتيجة واحدة في كل صفحة في المرحلة 4C-1.", "In 4C-1 the amendment form is offered for one result per page.")}</p>
          )}
          {r.data.results.length === 0 && <Empty text={T(lang, "لا توجد نتائج.", "No results.")} />}
        </>
      )}
    </Frame>
  );
}
