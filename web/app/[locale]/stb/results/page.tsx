// PG-STB-RESULTS (M09, 3C-5). Results of pulled timepoints per study. ANALYST sees own assignments only (DB rule, wf_list_stability_results).
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import StbStudyPicker from "@/components/w1/StbStudyPicker";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbStudy, type StbResultRow, STB_NOTE, stbLabel } from "@/lib/w1/stb";

export default async function Page({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  const g = await guard("/stb/results");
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
        <Section title={T(lang, "نتائج الثباتية", "Stability results")}>
          {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={null} path={`/${lang}/stb/results`} />}
          <p>{studies.ok ? T(lang, "اختر دراسة لعرض نتائجها.", "Choose a study to see its results.") : T(lang, "دورك لا يسمح بعرض قائمة الدراسات. افتح الدراسة من رابطها.", "Your role cannot list studies. Open a study from its link.")}</p>
        </Section>
      </Frame>
    );
  }
  const r = await apiGet<StbResultRow[]>(`/api/v1/wf3/stability/studies/${study}/results`);
  return (
    <Frame g={g}>
      <Section title={T(lang, "نتائج الثباتية", "Stability results")}>
        {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={study} path={`/${lang}/stb/results`} />}
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل النتائج. (${r.code})`, `Could not load results. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "النقطة", "Target"), T(lang, "تاريخ السحب", "Pulled at"), T(lang, "الفحص", "Test"), T(lang, "المعامل", "Parameter"), T(lang, "القيمة", "Value"), T(lang, "الوحدة", "Unit"), T(lang, "الحالة", "Run status"), T(lang, "التشغيل", "Run")]}
            rows={r.data.map((x) => [
              x.target, x.pulled_at?.slice(0, 16).replace("T", " ") ?? "—", x.test_code ?? "—", x.parameter,
              x.result_display_value ?? (x.value_numeric != null ? String(x.value_numeric) : x.value_text ?? "—"), x.unit_code ?? "—", stbLabel(x.run_status), x.run_no != null ? String(x.run_no) : "—",
            ])}
            empty={T(lang, "لا توجد نتائج مسحوبة لهذه الدراسة (أو لا تملك صلاحية رؤيتها).", "No pulled results for this study, or none visible to your role.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
