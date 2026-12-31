// PG-STB-TRENDS (M09, 3C-5). Derived trend series per study: numeric results only. Read only, PROVISIONAL (GAP-11).
// Shown as a table of points. No chart and no shelf-life estimate are built (logged in the report).
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import StbStudyPicker from "@/components/w1/StbStudyPicker";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbStudy, type StbTrend, STB_NOTE } from "@/lib/w1/stb";

export default async function Page({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  const g = await guard("/stb/trends");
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
        <Section title={T(lang, "مخططات الاتجاه (مؤقت)", "Trend charts (provisional)")}>
          {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={null} path={`/${lang}/stb/trends`} />}
          <p>{studies.ok ? T(lang, "اختر دراسة لعرض اتجاهاتها.", "Choose a study to see its trends.") : T(lang, "دورك لا يسمح بعرض قائمة الدراسات. افتح الدراسة من رابطها.", "Your role cannot list studies. Open a study from its link.")}</p>
        </Section>
      </Frame>
    );
  }
  const r = await apiGet<StbTrend[]>(`/api/v1/wf3/stability/studies/${study}/trends`);
  return (
    <Frame g={g}>
      <Section title={T(lang, "مخططات الاتجاه (مؤقت)", "Trend charts (provisional)")}>
        {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={study} path={`/${lang}/stb/trends`} />}
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الاتجاهات. (${r.code})`, `Could not load trends. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "الفحص", "Test"), T(lang, "المعامل", "Parameter"), T(lang, "الوحدة", "Unit"), T(lang, "عدد النقاط", "Points"), T(lang, "القيم حسب النقطة", "Values by timepoint")]}
            rows={r.data.map((t) => [
              t.test_code ?? "—", t.parameter, t.unit_code ?? "—", String(t.point_count),
              t.points.map((p) => `${p.timepoint}: ${p.value ?? "—"}`).join(" · "),
            ])}
            empty={T(lang, "لا توجد قيم رقمية مسحوبة بعد.", "No numeric pulled values yet.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
