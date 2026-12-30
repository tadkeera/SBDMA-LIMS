import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TRN-COMPETENCY (M13). Record an assessment: POST /api/v1/competencies. Self-assessment is refused (403 SELF_ASSESSMENT). ANALYST sees own assessments only.
export default async function CompetencyPage() {
  const g = await guard("/trn/competency");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = !!user?.roles.some((r) => ["TRAINING_COORDINATOR", "DEPT_MANAGER", "QA_OFFICER"].includes(r));
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/competencies");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل التقييمات (${r.code}).`, `Could not load assessments (${r.code}).`)} /> : (
        <Table head={[T(lang, "المستخدم", "User"), T(lang, "نوع التقييم", "Type"), T(lang, "النتيجة", "Outcome"), T(lang, "صالح حتى", "Valid until"), T(lang, "تاريخ التقييم", "Assessed on")]}
          rows={rowsOf(r).map((x) => [String(x.user_id).slice(0, 8), String(x.assessment_type), <Badge key="o" tone={x.outcome === "COMPETENT" ? "ok" : "bad"}>{String(x.outcome)}</Badge>,
            fmtDate(x.valid_until as string | null, lang), fmtDate(String(x.assessed_at), lang)])}
          empty={T(lang, "لا توجد تقييمات كفاءة بعد.", "No competency assessments yet.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل تقييم كفاءة", "Record a competency assessment")}>
          <ApiForm lang={lang} endpoint="/api/v1/competencies" submitLabel={T(lang, "حفظ التقييم", "Save assessment")}
            fields={[
              { name: "user_id", label: T(lang, "معرّف المحلل (UUID)", "Analyst user ID (UUID)"), type: "text", required: true, dir: "ltr", hint: T(lang, "قائمة المستخدمين غير متاحة بعد (GAP-2C3-USER-PICKER)", "User list not available yet (GAP-2C3-USER-PICKER)") },
              { name: "assessment_type", label: T(lang, "نوع التقييم", "Assessment type"), type: "select", required: true, options: ["WRITTEN", "PRACTICAL", "OBSERVATION", "PROFICIENCY", "REQUALIFICATION"].map((v) => ({ value: v, label: v })) },
              { name: "outcome", label: T(lang, "النتيجة", "Outcome"), type: "select", required: true, options: ["COMPETENT", "NEEDS_RETRAINING", "NOT_COMPETENT"].map((v) => ({ value: v, label: v })) },
              { name: "valid_until", label: T(lang, "صالح حتى", "Valid until"), type: "date" },
              { name: "training_record_id", label: T(lang, "معرّف سجل التدريب (اختياري)", "Training record ID (optional)"), type: "text", dir: "ltr" },
              { name: "evidence_document_id", label: T(lang, "معرّف مستند الدليل (اختياري)", "Evidence document ID (optional)"), type: "text", dir: "ltr" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
