// PG-STB-SCHEDULE (M09, 3C-5). Scheduled stability timepoints across Active studies. Read only.
// No due-date column exists in the schema, so this lists scheduled points without calendar dates (logged in the report).
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbScheduleRow, STB_NOTE, stbLabel } from "@/lib/w1/stb";

export default async function Page() {
  const g = await guard("/stb/schedule");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<StbScheduleRow[]>("/api/v1/wf3/stability/schedule");
  return (
    <Frame g={g}>
      <Section title={T(lang, "الفحوصات المجدولة", "Scheduled tests")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الجدول. (${r.code})`, `Could not load the schedule. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "البروتوكول", "Protocol"), T(lang, "التشغيلة", "Batch"), T(lang, "النقطة", "Target"), T(lang, "الشرط", "Condition"), T(lang, "الحاضنة", "Chamber"), T(lang, "حالة الدراسة", "Study status")]}
            rows={r.data.map((s) => [s.protocol_code ?? "—", s.batch_no ?? "—", s.target, s.condition_code ?? "—", s.chamber_code ?? "—", stbLabel(s.study_status)])}
            empty={T(lang, "لا توجد فحوصات مجدولة في الدراسات الفعّالة.", "No scheduled tests in active studies.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
