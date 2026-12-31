// PG-STB-TIMEPOINTS (M09, 3C-5). Timepoints per study. QA_OFFICER / DEPT_MANAGER add and schedule; pulls by QA / DEPT / RECEPTION_OFFICER (0030 rules).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import StbStudyPicker from "@/components/w1/StbStudyPicker";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbStudy, type StbTimepoint, type StbChamber, type StbCondition, type StbPullCandidate, STB_NOTE, stbLabel } from "@/lib/w1/stb";

export default async function Page({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  const g = await guard("/stb/timepoints");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const study = sp.study && /^[0-9a-f-]{36}$/i.test(sp.study) ? sp.study : null;
  const canAdd = hasRole(user, "QA_OFFICER", "DEPT_MANAGER");
  const canPull = hasRole(user, "QA_OFFICER", "DEPT_MANAGER", "RECEPTION_OFFICER");
  const studies = await apiGet<StbStudy[]>("/api/v1/wf3/stability/studies");
  // A role may read a study by id but not list studies (0038 role lists). The picker then stays hidden.
  const studyList = studies.ok ? studies.data : [];
  if (!study) {
    return (
      <Frame g={g}>
        <Section title={T(lang, "نقاط السحب", "Timepoints")}>
          {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={null} path={`/${lang}/stb/timepoints`} />}
          <p>{studies.ok ? T(lang, "اختر دراسة لعرض نقاط سحبها.", "Choose a study to see its timepoints.") : T(lang, "دورك لا يسمح بعرض قائمة الدراسات. افتح الدراسة من رابطها.", "Your role cannot list studies. Open a study from its link.")}</p>
        </Section>
      </Frame>
    );
  }
  const [tp, ch, cond, cands] = await Promise.all([
    apiGet<StbTimepoint[]>(`/api/v1/wf3/stability/studies/${study}/timepoints`),
    apiGet<StbChamber[]>("/api/v1/wf3/stability/chambers"),
    apiGet<StbCondition[]>("/api/v1/wf3/stability/conditions"),
    canPull ? apiGet<StbPullCandidate[]>(`/api/v1/wf3/stability/studies/${study}/pull-candidates`) : Promise.resolve(null),
  ]);
  return (
    <Frame g={g}>
      <Section title={T(lang, "نقاط السحب", "Timepoints")}>
        {studies.ok && <StbStudyPicker lang={lang} studies={studyList} current={study} path={`/${lang}/stb/timepoints`} />}
        {!tp.ok ? <ErrorState text={T(lang, `تعذر تحميل نقاط السحب. (${tp.code})`, `Could not load timepoints. (${tp.code})`)} /> : (
          <Table
            head={[T(lang, "النقطة", "Target"), T(lang, "الحالة", "Status"), T(lang, "الشرط", "Condition"), T(lang, "الحاضنة", "Chamber"), T(lang, "العينة", "Sample"), T(lang, "تاريخ السحب", "Pulled at"), canPull ? T(lang, "سحب", "Pull") : ""]}
            rows={tp.data.map((t) => [
              t.target, stbLabel(t.status), t.condition_code ?? "—", t.chamber_code ?? "—", t.sample_id ? <code key="s" dir="ltr">{t.sample_id.slice(0, 8)}</code> : "—", t.pulled_at?.slice(0, 16).replace("T", " ") ?? "—",
              canPull && t.status === "Scheduled" && cands && cands.ok ? (
                <ApiForm key="p" lang={lang} endpoint={`/api/v1/wf3/stability/timepoints/${t.id}/pull`} submitLabel={T(lang, "سحب", "Pull")} refreshOnSuccess
                  fields={[{ name: "sample_id", label: T(lang, "العينة", "Sample"), type: "select", required: true, options: cands.data.map((c) => ({ value: c.id, label: c.sample_no })) }]} />
              ) : null,
            ])}
            empty={T(lang, "لا توجد نقاط سحب لهذه الدراسة.", "No timepoints for this study.")} />
        )}
      </Section>
      {canAdd && ch.ok && cond.ok && (
        <Section title={T(lang, "إضافة نقطة سحب", "Add a timepoint")}>
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/stability/studies/${study}/timepoints`} submitLabel={T(lang, "إضافة", "Add")} refreshOnSuccess
            fields={[
              { name: "target", label: T(lang, "النقطة الزمنية", "Target (e.g. 3M)"), type: "text", required: true, dir: "ltr" },
              { name: "condition_id", label: T(lang, "الشرط", "Condition"), type: "select", required: true, options: cond.data.map((k) => ({ value: k.id, label: k.code })) },
              { name: "chamber_id", label: T(lang, "الحاضنة", "Chamber"), type: "select", required: true, options: ch.data.map((c) => ({ value: c.id, label: c.chamber_code })) },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
