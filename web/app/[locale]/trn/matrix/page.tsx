import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TRN-MATRIX (M13). Courses by user. Recording a completed course: POST /api/v1/training-records (TRAINING_COORDINATOR). The database checks the evidence type (TRAINING_RECORD).
// A user picker does not exist yet, so the user is entered as an ID (GAP-2C3-USER-PICKER). ANALYST sees own records only.
export default async function TrainingMatrixPage() {
  const g = await guard("/trn/matrix");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = !!user?.roles.includes("TRAINING_COORDINATOR");
  const [rec, courses] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/training-records"), apiGet<Record<string, unknown>[]>("/api/v1/training-courses")]);
  const cs = rowsOf(courses);
  const users = [...new Set(rowsOf(rec).map((x) => String(x.user_id)))];
  const cell = (u: string, c: string) => {
    const x = rowsOf(rec).find((y) => String(y.user_id) === u && String(y.course_id) === c);
    return x ? <Badge key={u + c} tone={x.status === "Completed" ? "ok" : "bad"}>{String(x.status)}</Badge> : "—";
  };
  const err = !rec.ok ? rec : !courses.ok ? courses : null;
  return (
    <Frame g={g}>
      {err ? <ErrorState text={T(lang, `تعذر تحميل المصفوفة (${err.code}).`, `Could not load the matrix (${err.code}).`)} /> : (
        users.length === 0 ? <Empty text={T(lang, "لا توجد سجلات تدريب بعد.", "No training records yet.")} /> : (
          <Table head={[T(lang, "المستخدم", "User"), ...cs.map((c) => String(c.code))]}
            rows={users.map((u) => [u.slice(0, 8), ...cs.map((c) => cell(u, String(c.id)))])}
            empty="" />
        )
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل إكمال دورة", "Record a completed course")}>
          <ApiForm lang={lang} endpoint="/api/v1/training-records" submitLabel={T(lang, "حفظ السجل", "Save record")}
            fields={[
              { name: "user_id", label: T(lang, "معرّف المستخدم (UUID)", "User ID (UUID)"), type: "text", required: true, dir: "ltr", hint: T(lang, "قائمة المستخدمين غير متاحة بعد (GAP-2C3-USER-PICKER)", "User list not available yet (GAP-2C3-USER-PICKER)") },
              { name: "course_id", label: T(lang, "الدورة", "Course"), type: "select", required: true, options: cs.map((c) => ({ value: String(c.id), label: `${c.code} · ${c.title}` })) },
              { name: "completed_at", label: T(lang, "تاريخ الإكمال", "Completed on"), type: "datetime", required: true },
              { name: "expires_at", label: T(lang, "تاريخ الانتهاء (اختياري)", "Expires on (optional)"), type: "datetime" },
              { name: "evidence_document_id", label: T(lang, "معرّف مستند الشهادة (اختياري)", "Certificate document ID (optional)"), type: "text", dir: "ltr" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
