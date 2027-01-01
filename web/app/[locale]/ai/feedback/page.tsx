import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-AI-FEEDBACK (M18, Station 6C-1). Policy-violation view (ai_policy_events, blocked AI requests) and feedback list.
// Roles for the lists: QA_OFFICER, SUPER_ADMIN, AUDITOR. Submitting feedback is limited to the assistant's own messages (API-enforced).
export default async function AiFeedbackPage() {
  const g = await guard("/ai/feedback");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canSeeLists = hasRole(user, "QA_OFFICER", "SUPER_ADMIN", "AUDITOR");
  const [events, fb] = canSeeLists
    ? await Promise.all([
        apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/policy-events"),
        apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/feedback"),
      ])
    : [null, null];
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      {canSeeLists && events && (
        <Section title={T(lang, "انتهاكات السياسة (الطلبات المحظورة)", "Policy violations (blocked requests)")}>
          {!events.ok ? <ErrorState text={T(lang, `تعذر تحميل السجل (${events.code}).`, `Could not load the log (${events.code}).`)} /> : (
            <Table
              head={[T(lang, "الوقت", "When"), T(lang, "الإجراء", "Action"), T(lang, "سبب الرفض", "Blocked reason"), T(lang, "النوع", "Event type")]}
              rows={rowsOf(events).map((x) => [String(x.occurred_at ?? x.created_at ?? "—"), <code key="a" dir="ltr">{String(x.action_type)}</code>, String(x.blocked_reason ?? "—"), x.blocked_reason ? T(lang, "محظور", "Blocked") : T(lang, "مسجّل", "Logged")])}
              empty={T(lang, "لا توجد انتهاكات مسجلة.", "No policy violations are logged.")}
            />
          )}
        </Section>
      )}
      {canSeeLists && fb && (
        <Section title={T(lang, "التقييمات", "Feedback")}>
          {!fb.ok ? <ErrorState text={T(lang, `تعذر تحميل التقييمات (${fb.code}).`, `Could not load feedback (${fb.code}).`)} /> : (
            <Table
              head={[T(lang, "الرسالة", "Message"), T(lang, "التقييم", "Rating"), T(lang, "رمز المشكلة", "Issue code"), T(lang, "تاريخ التقييم", "Evaluated at")]}
              rows={rowsOf(fb).map((x) => [<code key="m" dir="ltr">{String(x.message_id)}</code>, String(x.rating), String(x.issue_code ?? "—"), String(x.evaluated_at ?? "—")])}
              empty={T(lang, "لا توجد تقييمات.", "No feedback.")}
            />
          )}
        </Section>
      )}
      <Section title={T(lang, "تقييم إجابة", "Rate an answer")}>
        <ActionPanel lang={lang} title={T(lang, "تقييم رسالة مساعد", "Rate an assistant message")} endpoint="/api/v1/wf6/ai/messages/{id}/feedback" pathParam={{ label: T(lang, "معرّف الرسالة", "Message id"), placeholder: "uuid" }} submitLabel={T(lang, "إرسال التقييم", "Submit rating")}
          fields={[
            { name: "rating", label: T(lang, "التقييم", "Rating"), type: "select", required: true, dir: "ltr", options: [{ value: "USEFUL", label: "USEFUL" }, { value: "NOT_USEFUL", label: "NOT_USEFUL" }, { value: "WRONG_SOURCE", label: "WRONG_SOURCE" }] },
            { name: "comments", label: T(lang, "ملاحظات", "Comments") },
          ]} />
      </Section>
      <Gap lang={lang} id="GAP-6C1-12" ar="لا توجد في 6B قراءة لتقييمات الرسالة لكل مستخدم، ولا تصدير لسجل الانتهاكات، ولا فلتر حسب الفترة؛ قراءة السجلات محدودة بالأدوار المذكورة." en="6B has no per-user feedback read, no policy-event export and no period filter; reading the logs is limited to the roles listed." />
    </Frame>
  );
}
