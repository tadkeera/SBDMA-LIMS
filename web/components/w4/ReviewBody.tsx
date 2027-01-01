// Shared body for one sample on the M11 review screens (server component, DEC-87). Shows the header, the latest results
// with their review state, the version history (AT-10) and the review trail. Actions come from the page (action prop).
import type { ReactNode } from "react";
import { T } from "@/lib/w1/core";
import { Section, Table, Badge } from "@/lib/w1/ui";
import { type SampleReview, type ReviewResult, decisionLabel, shortId, type Lang } from "@/lib/w4/review";

export default function ReviewBody({ lang, review, action }: { lang: Lang; review: SampleReview; action: (r: ReviewResult) => ReactNode }) {
  const s = review.sample;
  const yes = (v: boolean) => (v ? <Badge tone="ok">{T(lang, "نعم", "Yes")}</Badge> : <Badge>{T(lang, "لا", "No")}</Badge>);
  return (
    <>
      <Section title={T(lang, "العينة", "Sample")}>
        <p>
          <strong>{s.sample_no}</strong> · {T(lang, "الحالة", "Status")}: {s.status} · {T(lang, "OOS مفتوح", "Open OOS")}: {s.open_oos ? <Badge tone="bad">{T(lang, "نعم", "Yes")}</Badge> : <Badge>{T(lang, "لا", "No")}</Badge>}
        </p>
      </Section>
      <Section title={T(lang, "النتائج الحالية وحالة المراجعة", "Current results and review state")}>
        <Table
          head={[T(lang, "الاختبار", "Test"), T(lang, "المعامل", "Parameter"), T(lang, "القيمة", "Value"), T(lang, "الإصدار", "Version"),
            T(lang, "فني", "Tech"), T(lang, "ضمان جودة", "QA"), T(lang, "نهائي (مقفل)", "Final (locked)"), T(lang, "إجراء", "Action")]}
          rows={review.results.map((r) => [
            r.test_name ?? r.test_code ?? "—",
            r.parameter ?? "—",
            r.value_display ?? r.value_text ?? String(r.value_numeric ?? "—"),
            String(r.version_no),
            yes(r.approved_tech),
            yes(r.approved_qa),
            yes(r.approved_final),
            action(r),
          ])}
          empty={T(lang, "لا توجد نتائج لهذه العينة.", "This sample has no results.")} />
      </Section>
      <Section title={T(lang, "سجل إصدارات النتائج", "Result version history")}>
        <Table
          head={[T(lang, "الاختبار", "Test"), T(lang, "المعامل", "Parameter"), T(lang, "الإصدار", "Version"), T(lang, "القيمة", "Value"), T(lang, "المعرّف", "Result id")]}
          rows={review.history.map((h) => [h.test_code ?? "—", h.parameter ?? "—", String(h.version_no), h.value_display ?? "—", shortId(h.result_id)])}
          empty={T(lang, "لا يوجد سجل.", "No history.")} />
      </Section>
      <Section title={T(lang, "سجل المراجعات والتوقيعات", "Review and signature trail")}>
        <Table
          head={[T(lang, "المرحلة", "Review"), T(lang, "القرار", "Decision"), T(lang, "المراجع", "Reviewer"), T(lang, "وقت التوقيع (UTC)", "Signed at (UTC)"), T(lang, "الإصدار", "Version"), T(lang, "التوقيع", "Signature")]}
          rows={review.reviews.map((rv) => [
            rv.review_type, decisionLabel(lang, rv.decision), rv.reviewer_name, new Date(rv.signed_at).toISOString().replace("T", " ").slice(0, 19),
            String(rv.result_version), shortId(rv.signature_id),
          ])}
          empty={T(lang, "لا توجد مراجعات بعد.", "No reviews yet.")} />
      </Section>
    </>
  );
}
