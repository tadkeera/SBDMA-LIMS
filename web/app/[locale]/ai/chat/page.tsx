import { guard, T } from "@/lib/w1/core";
import { Frame, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import ChatPanel from "@/components/w6/ChatPanel";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";

// PG-AI-CHAT (M18, Station 6C-1). Advisory Q&A through /api/v1/wf6/ai. No external provider. Nothing is saved to a structured table.
// The output gate panel shows a blocked action refused with a visible message; the refusal is logged in ai_policy_events (PG-AI-FEEDBACK).
export default async function AiChatPage() {
  const g = await guard("/ai/chat");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const blocked = ["APPROVE", "SIGN", "ISSUE_COA", "CLOSE_OOS"];
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "محادثة استشارية", "Advisory chat")}>
        <ChatPanel lang={lang} />
      </Section>
      <Section title={T(lang, "اختبار البوابة: إجراء محظور", "Gate check: restricted action")}>
        <ActionPanel lang={lang} title={T(lang, "طلب استخدام مخرج الذكاء الاصطناعي", "Request to use AI output")} endpoint="/api/v1/wf6/ai/output-requests" submitLabel={T(lang, "إرسال الطلب", "Send request")}
          note={T(lang, "الإجراءات الاستشارية (SEARCH وSUMMARY وINSIGHT وPDF_EXTRACT) مسموحة. أي إجراء آخر يُرفض ويُسجَّل.", "Advisory actions (SEARCH, SUMMARY, INSIGHT, PDF_EXTRACT) are allowed. Any other action is refused and logged.")}
          fields={[{ name: "action", label: T(lang, "الإجراء", "Action"), type: "select", required: true, dir: "ltr", options: [...["SEARCH", "SUMMARY", "INSIGHT", "PDF_EXTRACT"], ...blocked].map((v) => ({ value: v, label: v })) }]} />
      </Section>
      <Gap lang={lang} id="GAP-6C1-06" ar="واجهة 6B لا تُرجع نص الإجابة ولا الاستشهادات نفسها، بل الحالة وعددها فقط؛ ولا توجد قائمة بالجلسات السابقة." en="The 6B API does not return answer text or citation rows, only a status and a count; there is no list of earlier sessions." />
    </Frame>
  );
}
