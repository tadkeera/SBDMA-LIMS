import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { Gap } from "@/components/w6/Notices";
import { API } from "@/components/w6/ValScreen";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-VAL-SUMMARY (M21, Station 6C-3). Read-only summary from wf6_val_summary for one project (?project=<uuid>).
// QA_SignOff stays empty (DEC-49): there is no write path here. No VSR approval RPC exists (GAP-6C3-14).
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const LABEL: Record<string, { ar: string; en: string }> = {
  documents: { ar: "الوثائق", en: "Documents" },
  documents_approved: { ar: "الوثائق المعتمدة", en: "Approved documents" },
  requirements: { ar: "المتطلبات", en: "Requirements" },
  tests_approved: { ar: "الاختبارات المعتمدة", en: "Approved tests" },
  tests_failed: { ar: "الاختبارات الفاشلة", en: "Failed tests" },
  evidence: { ar: "الأدلة", en: "Evidence" },
};

export default async function ValSummaryPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const g = await guard("/val/summary");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const { project } = await searchParams;
  const projects = await apiGet<Record<string, unknown>[]>(`${API}/projects`);
  const chosen = project && UUID.test(project) ? project : "";
  const summary = chosen ? await apiGet<Record<string, unknown>>(`${API}/summary?project_id=${chosen}`) : null;

  return (
    <Frame g={g}>
      <p className="small muted" data-testid="online-only">
        {T(lang, "أونلاين فقط: ملخص للقراءة. لا يوجد زر اعتماد للتقرير (VSR) في هذه الحزمة.", "Online only: read-only summary. No VSR approval button exists in this station.")}
      </p>
      <Section title={T(lang, "اختر مشروع التحقق", "Choose a validation project")}>
        {!projects.ok ? (
          <ErrorState text={T(lang, `تعذر تحميل المشاريع (${projects.code}).`, `Could not load projects (${projects.code}).`)} />
        ) : (
          <form method="get" className="card" style={{ display: "grid", gap: 8 }}>
            <label>
              {T(lang, "المشروع", "Project")}
              <select name="project" defaultValue={chosen} required>
                <option value="">{T(lang, "اختر", "Select")}</option>
                {rowsOf(projects).map((p) => (
                  <option key={String(p.id)} value={String(p.id)}>
                    {`${String(p.system_name ?? "—")} (${String(p.environment ?? "—")})`}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">{T(lang, "عرض الملخص", "Show summary")}</button>
          </form>
        )}
      </Section>
      {project && !chosen && <ErrorState text={T(lang, "معرّف المشروع غير صالح.", "The project ID is not valid.")} />}
      {summary && (
        <Section title={T(lang, "ملخص التحقق", "Validation summary")}>
          <p data-testid="qa-signoff">
            <strong>QA_SignOff:</strong>{" "}
            {T(lang, "بانتظار التوقيع البشري لضمان الجودة (Pending Human QA Sign-Off)", "Pending Human QA Sign-Off (بانتظار التوقيع البشري لضمان الجودة)")}
          </p>
          {!summary.ok ? (
            <ErrorState text={T(lang, `تعذر تحميل الملخص (${summary.code}).`, `Could not load the summary (${summary.code}).`)} />
          ) : (
            <Table
              head={[T(lang, "البند", "Item"), T(lang, "القيمة", "Value")]}
              rows={Object.entries(summary.data).map(([k, v]) => [
                LABEL[k] ? T(lang, LABEL[k].ar, LABEL[k].en) : <code key={k} dir="ltr">{k}</code>,
                typeof v === "object" ? "—" : String(v),
              ])}
              empty={T(lang, "لا توجد بيانات.", "No data.")}
            />
          )}
        </Section>
      )}
      <Gap
        lang={lang}
        id="GAP-6C3-14"
        ar="لا توجد دالة اعتماد لتقرير VSR في 0056 أو 0059، فلا يوجد إجراء اعتماد أو قفل خادمي لإطلاق النظام؛ تُعرض الأرقام فقط."
        en="No VSR approval function exists in 0056 or 0059, so there is no approval action or server-side release lock; only the figures are shown."
      />
    </Frame>
  );
}
