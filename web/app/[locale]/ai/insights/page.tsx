import { guard, T } from "@/lib/w1/core";
import { Frame, Section, ErrorState } from "@/lib/w1/ui";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";
import { apiGet } from "@/lib/w1/serverApi";

// PG-AI-INSIGHTS (M18, Station 6C-1). Advisory insights from /api/v1/wf6/ai/insights. Roles: LAB_DIRECTOR, QA_OFFICER, AUDITOR.
// Output is a JSON object rendered as label/value rows, so no raw HTML from the server reaches the page.
export default async function AiInsightsPage() {
  const g = await guard("/ai/insights");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>>("/api/v1/wf6/ai/insights");
  const entries = r.ok && r.data && typeof r.data === "object" ? Object.entries(r.data) : [];
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "الرؤى الاسترشادية", "Advisory insights")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الرؤى (${r.code}).`, `Could not load insights (${r.code}).`)} /> : (
          <ul className="card" style={{ display: "grid", gap: 6 }}>
            {entries.length === 0 && <li className="muted">{T(lang, "لا توجد رؤى.", "No insights.")}</li>}
            {entries.map(([k, v]) => (
              <li key={k}><code dir="ltr">{k}</code>: <span dir="ltr">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span></li>
            ))}
          </ul>
        )}
      </Section>
      <Gap lang={lang} id="GAP-6C1-11" ar="الرؤى مجمّعة ولا توجد فلاتر حسب الفترة أو القسم. تخصيص الرؤى حسب القسم مؤجَّل بعد MVP (DEC-110)، ولذلك لا تظهر هذه الشاشة لدور DEPT_MANAGER، ويطابق ذلك حارس قاعدة البيانات (LAB_DIRECTOR وQA_OFFICER وAUDITOR)." en="Insights are aggregated; there is no filter by period or department. Department-scoped insights are DEFERRED after MVP (DEC-110), so this screen is not shown to DEPT_MANAGER, matching the database guard (LAB_DIRECTOR, QA_OFFICER, AUDITOR)." />
    </Frame>
  );
}
