import ValScreen, { API, R } from "@/components/w6/ValScreen";

// PG-VAL-TRACE (M21, Station 6C-3). Traceability matrix from wf6_val_trace_matrix. A requirement with no test, or a passed test
// with no evidence, is shown as a coverage gap (AT-27). Coverage % counts requirements that reach a test.
type Row = Record<string, unknown>;

function coverageOf(rows: Row[]) {
  const reqs = new Map<string, boolean>();
  for (const r of rows) {
    const id = String(r.req_id ?? "");
    reqs.set(id, (reqs.get(id) ?? false) || !!r.test_uuid);
  }
  const total = reqs.size;
  const covered = [...reqs.values()].filter(Boolean).length;
  return { total, covered, pct: total === 0 ? 0 : Math.round((covered / total) * 100) };
}

export default function ValTracePage() {
  return (
    <ValScreen
      config={{
        route: "/val/trace",
        lists: [
          {
            title: { ar: "مصفوفة التتبع", en: "Traceability matrix" },
            endpoint: `${API}/trace-matrix`,
            empty: { ar: "لا توجد روابط تتبع مسجلة لهذا المشروع بعد.", en: "No trace links are recorded for this project yet." },
            summary: (rows, lang) => {
              const c = coverageOf(rows as Row[]);
              return (
                <p className="small" data-testid="coverage">
                  {lang === "ar"
                    ? `التغطية: ${c.covered} من ${c.total} متطلباً مرتبطاً باختبار (${c.pct}%).`
                    : `Coverage: ${c.covered} of ${c.total} requirements linked to a test (${c.pct}%).`}
                </p>
              );
            },
            cols: [
              { key: "req_text", label: { ar: "المتطلب", en: "Requirement" } },
              { key: "risk_class", label: { ar: "فئة المخاطرة", en: "Risk class" }, ltr: true },
              { key: "design_ref", label: { ar: "مرجع التصميم", en: "Design ref" }, ltr: true },
              { key: "test_case", label: { ar: "حالة الاختبار", en: "Test case" }, ltr: true },
              { key: "test_status", label: { ar: "نتيجة الاختبار", en: "Test result" }, ltr: true },
              { key: "evidence_uuid", label: { ar: "الدليل", en: "Evidence" }, ltr: true },
              { key: "open_deviations", label: { ar: "انحرافات مفتوحة", en: "Open deviations" }, ltr: true },
              {
                key: "coverage",
                label: { ar: "الحالة", en: "Coverage" },
                view: (row, lang) => {
                  if (!row.test_uuid) return <strong style={{ color: "#b00020" }}>{lang === "ar" ? "فجوة: بلا اختبار" : "Gap: no test"}</strong>;
                  if (row.test_status === "Pass" && !row.evidence_uuid) return <strong style={{ color: "#b00020" }}>{lang === "ar" ? "فجوة: بلا دليل" : "Gap: no evidence"}</strong>;
                  return lang === "ar" ? "مغطّى" : "Covered";
                },
              },
            ],
          },
        ],
        writes: [
          {
            title: { ar: "إضافة رابط تتبع", en: "Add a trace link" },
            endpoint: `${API}/trace-links`,
            roles: R.traceAdd,
            submit: { ar: "إضافة الرابط", en: "Add link" },
            fields: [
              { name: "requirement_id", label: { ar: "معرّف المتطلب (UUID)", en: "Requirement ID (UUID)" }, required: true, dir: "ltr" },
              { name: "design_ref", label: { ar: "مرجع التصميم (اختياري)", en: "Design ref (optional)" }, dir: "ltr" },
              { name: "test_id", label: { ar: "معرّف الاختبار (UUID، اختياري)", en: "Test ID (UUID, optional)" }, dir: "ltr" },
              { name: "evidence_id", label: { ar: "معرّف الدليل (UUID، اختياري)", en: "Evidence ID (UUID, optional)" }, dir: "ltr" },
            ],
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-07",
            ar: "تصدير مصفوفة التتبع (ملف) غير مخدوم: لا يوجد مسار تصدير في واجهة 6B. الظاهر على الشاشة هو العرض فقط.",
            en: "Exporting the trace matrix (a file) is not served: there is no export route in the 6B API. The screen shows the view only.",
          },
        ],
      }}
    />
  );
}
