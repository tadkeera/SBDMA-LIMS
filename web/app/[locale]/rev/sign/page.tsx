// PG-REV-SIGN (M11, 4C-1, DEC-87). Signature capture for one review decision: the meaning is fixed by the review type,
// the password is re-entered and checked on the server (REAUTH_REQUIRED), and the record is signed in the database.
// The password is never placed in the URL. The decision is sent to /api/v1/wf4/results/{id}/review.
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type SampleReview, type ReviewType, MEANING, REVIEW_ROLE, UUID_RE, decisionLabel } from "@/lib/w4/review";

const ALLOWED: Record<ReviewType, string[]> = {
  TECHNICAL: ["APPROVED_TECH", "RETURNED"],
  QA: ["APPROVED_QA", "REJECTED_QA", "RETURNED"],
  FINAL: ["APPROVED_FINAL", "RETURNED"],
};
const NEXT_PAGE: Record<ReviewType, string> = { TECHNICAL: "/rev/tech", QA: "/qlt/qa-review", FINAL: "/rev/approval" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/rev/sign");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const type = sp.type as ReviewType | undefined;
  const decision = sp.decision ?? "";
  const result = sp.result ?? "";
  const sample = sp.sample ?? "";
  const valid = !!type && type in ALLOWED && ALLOWED[type].includes(decision) && UUID_RE.test(result) && UUID_RE.test(sample);
  if (!valid) return <Frame g={g}><ErrorState text={T(lang, "رابط التوقيع غير صالح.", "This signature link is not valid.")} /></Frame>;
  const t = type as ReviewType;
  if (!hasRole(user, REVIEW_ROLE[t])) {
    return <Frame g={g}><ErrorState text={T(lang, "لا تملك صلاحية التوقيع لهذا القرار.", "You do not have the right to sign this decision.")} /></Frame>;
  }
  const r = await apiGet<SampleReview>(`/api/v1/wf4/samples/${sample}/review`);
  const res = r.ok ? r.data.results.find((x) => x.result_id === result) : undefined;
  const isReject = decision === "RETURNED" || decision === "REJECTED_QA";
  return (
    <Frame g={g}>
      <h1>{T(lang, "التوقيع الإلكتروني", "Electronic signature")}</h1>
      <Section title={T(lang, "القرار المطلوب توقيعه", "Decision to sign")}>
        <p>
          <strong>{decisionLabel(lang, decision)}</strong> · {T(lang, "المعنى", "Meaning")}: <code>{MEANING[t]}</code>
        </p>
        {r.ok && res ? (
          <p>{T(lang, "العينة", "Sample")}: {r.data.sample.sample_no} · {res.test_name ?? res.test_code ?? "—"} · {res.parameter ?? "—"} · {T(lang, "القيمة", "Value")}: {res.value_display ?? res.value_text ?? String(res.value_numeric ?? "—")} · {T(lang, "الإصدار", "Version")} {res.version_no}</p>
        ) : <ErrorState text={T(lang, `تعذر تحميل تفاصيل النتيجة. (${r.ok ? "RESULT_NOT_IN_SAMPLE" : r.code})`, `Could not load the result details. (${r.ok ? "RESULT_NOT_IN_SAMPLE" : r.code})`)} />}
      </Section>
      <Section title={T(lang, "بيان التوقيع", "Signature statement")}>
        <p>
          {T(lang,
            "بتوقيعي أدناه أقرّ بأنني راجعت هذه النتيجة وأن القرار أعلاه قراري. يُسجَّل التوقيع باسمي مع الوقت والمعنى وبصمة السجل.",
            "By signing below I confirm that I reviewed this result and that the decision above is mine. The signature records my name, the time, the meaning and a record fingerprint.")}
        </p>
        <ApiForm
          lang={lang}
          endpoint={`/api/v1/wf4/results/${result}/review`}
          hidden={{ review_type: t, decision, meaning: MEANING[t] }}
          fields={[
            { name: "comments", label: T(lang, "ملاحظات", "Comments"), type: "textarea", required: false, hint: isReject ? T(lang, "يُنصح بكتابة السبب عند الإعادة أو الرفض.", "A reason is recommended for a return or rejection.") : undefined },
            { name: "password", label: T(lang, "أعد إدخال كلمة المرور للتوقيع", "Re-enter your password to sign"), type: "password", required: true },
          ]}
          submitLabel={T(lang, "توقيع وإرسال", "Sign and submit")}
          successHref={`/${lang}${NEXT_PAGE[t]}?sample=${sample}`}
        />
      </Section>
    </Frame>
  );
}
