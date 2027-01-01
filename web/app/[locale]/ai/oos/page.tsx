import { guard, T } from "@/lib/w1/core";
import { Frame, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";

// PG-AI-OOS (M18, Station 6C-1). Advisory summary of one OOS case, read through /api/v1/wf6/ai/oos/{id}/summary.
// It never closes an OOS or changes an investigation (AT-20). Roles: QA_OFFICER, TECH_REVIEWER, DEPT_MANAGER, AUTH_APPROVER, LAB_DIRECTOR.
export default async function AiOosPage() {
  const g = await guard("/ai/oos");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "ملخص ملف OOS", "OOS case summary")}>
        <ActionPanel lang={lang} title={T(lang, "عرض الملخص الاسترشادي", "Show the advisory summary")} method="GET" endpoint="/api/v1/wf6/ai/oos/{id}/summary" pathParam={{ label: T(lang, "معرّف ملف OOS", "OOS case id"), placeholder: "uuid" }} submitLabel={T(lang, "عرض الملخص", "Show summary")}
          note={T(lang, "ملخص استرشادي لا يُغني عن تحقيق QA الرسمي، ولا يغلق الملف.", "An advisory summary that does not replace the formal QA investigation and does not close the case.")} />
      </Section>
      <Gap lang={lang} id="GAP-6C1-10" ar="الملخص في 6B أرقام وحالات مجمّعة فقط؛ لا توجد روابط استشهاد لكل جملة، ولا تصدير كمذكرة عمل." en="The 6B summary is aggregated counts and states only; it has no per-sentence citation links and no working-note export." />
    </Frame>
  );
}
