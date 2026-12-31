// PG-STB-REPORTS (M09, 3C-5). Derived study summary. Read only. Report approval is deferred to Wave 4 (M11/M12); no approve or export is built here.
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, ErrorState } from "@/lib/w1/ui";
import StbStudyPicker from "@/components/w1/StbStudyPicker";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbStudy, type StbReport, STB_NOTE, stbLabel } from "@/lib/w1/stb";

export default async function Page({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  const g = await guard("/stb/reports");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const sp = await searchParams;
  const study = sp.study && /^[0-9a-f-]{36}$/i.test(sp.study) ? sp.study : null;
  const studies = await apiGet<StbStudy[]>("/api/v1/wf3/stability/studies");
  // A role may read a study by id but not list studies (0038 role lists). The picker then stays hidden.
  const studyList = studies.ok ? studies.data : [];
  if (!study) {
    return (
      <Frame g={g}>
        <Section title={T(lang, "تقارير الثباتية (مؤقت)", "Stability reports (provisional)")}>
          {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={null} path={`/${lang}/stb/reports`} />}
          <p>{studies.ok ? T(lang, "اختر دراسة لعرض ملخصها.", "Choose a study to see its summary.") : T(lang, "دورك لا يسمح بعرض قائمة الدراسات. افتح الدراسة من رابطها.", "Your role cannot list studies. Open a study from its link.")}</p>
        </Section>
      </Frame>
    );
  }
  const r = await apiGet<StbReport>(`/api/v1/wf3/stability/studies/${study}/report`);
  const rows: [string, string][] = r.ok ? [
    [T(lang, "حالة الدراسة", "Study status"), stbLabel(r.data.study_status)],
    [T(lang, "البروتوكول", "Protocol"), `${r.data.protocol_code ?? "—"} (${stbLabel(r.data.protocol_status)})`],
    [T(lang, "التشغيلة", "Batch"), r.data.batch_no ?? "—"],
    [T(lang, "المنتج", "Product"), r.data.product_code ?? "—"],
    [T(lang, "إجمالي النقاط", "Timepoints total"), String(r.data.timepoints_total)],
    [T(lang, "مجدولة", "Scheduled"), String(r.data.timepoints_scheduled)],
    [T(lang, "مسحوبة", "Pulled"), String(r.data.timepoints_pulled)],
    [T(lang, "آخر سحب", "Last pull"), r.data.last_pulled_at?.slice(0, 16).replace("T", " ") ?? "—"],
    [T(lang, "نتائج رقمية", "Numeric results"), String(r.data.results_numeric)],
    [T(lang, "الاعتماد", "Approval"), T(lang, "مؤجل إلى الموجة 4 (M11/M12)", "Deferred to Wave 4 (M11/M12)")],
    [T(lang, "حالة القاعدة", "Rule status"), T(lang, "مؤقت (GAP-11)", "PROVISIONAL (GAP-11)")],
  ] : [];
  return (
    <Frame g={g}>
      <Section title={T(lang, "ملخص الدراسة (مؤقت)", "Study summary (provisional)")}>
        {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={study} path={`/${lang}/stb/reports`} />}
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الملخص. (${r.code})`, `Could not load the summary. (${r.code})`)} /> : (
          <table>
            <tbody>
              {rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}
            </tbody>
          </table>
        )}
      </Section>
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
