import ValScreen, { API, R, TEST_COLS, TEST_FIELDS, EVIDENCE_FIELDS, DEVIATION_FIELDS, DEVIATION_COLS } from "@/components/w6/ValScreen";

// PG-VAL-OQ (M21, Station 6C-3). OQ test cases, approval (SoD), evidence and deviations with QA disposition.
export default function ValOqPage() {
  return (
    <ValScreen
      config={{
        route: "/val/oq",
        lists: [
          {
            title: { ar: "حالات اختبار OQ", en: "OQ test cases" },
            endpoint: `${API}/tests?phase=OQ`,
            empty: { ar: "لا توجد حالات اختبار OQ معتمدة وجاهزة للتنفيذ. تحقق من إغلاق IQ واعتماد بروتوكول OQ.", en: "No OQ test cases are approved and ready to run. Check that IQ is closed and the OQ protocol is approved." },
            cols: TEST_COLS,
          },
          {
            title: { ar: "الانحرافات المرتبطة", en: "Deviations" },
            endpoint: `${API}/deviations`,
            empty: { ar: "لا توجد انحرافات مسجلة.", en: "No deviations are recorded." },
            cols: DEVIATION_COLS,
          },
        ],
        writes: [
          {
            title: { ar: "تسجيل نتيجة حالة OQ", en: "Record an OQ result" },
            endpoint: `${API}/tests`,
            roles: R.testSave,
            submit: { ar: "تسجيل النتيجة", en: "Record result" },
            fields: TEST_FIELDS("OQ"),
          },
          {
            title: { ar: "اعتماد نتيجة OQ", en: "Approve an OQ result" },
            endpoint: `${API}/tests/{id}/approve`,
            roles: R.testApprove,
            pathParam: { label: { ar: "معرّف الاختبار للاعتماد", en: "Test ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنفّذ اعتماد تنفيذه (SoD).", en: "The executor cannot approve their own execution (SoD)." },
          },
          {
            title: { ar: "رفع دليل OQ (بصمة SHA-256)", en: "Register OQ evidence (SHA-256)" },
            endpoint: `${API}/evidence`,
            roles: R.evidence,
            submit: { ar: "تسجيل الدليل", en: "Register evidence" },
            fields: EVIDENCE_FIELDS,
          },
          {
            title: { ar: "تسجيل انحراف", en: "Record a deviation" },
            endpoint: `${API}/deviations`,
            roles: R.deviationRecord,
            submit: { ar: "تسجيل الانحراف", en: "Record deviation" },
            fields: DEVIATION_FIELDS,
          },
          {
            title: { ar: "معالجة انحراف (QA)", en: "Disposition a deviation (QA)" },
            endpoint: `${API}/deviations/{id}/disposition`,
            roles: R.deviationDispo,
            pathParam: { label: { ar: "معرّف الانحراف", en: "Deviation ID" }, placeholder: "UUID" },
            submit: { ar: "تسجيل المعالجة", en: "Record disposition" },
            fields: [{ name: "disposition", label: { ar: "نص المعالجة", en: "Disposition text" }, required: true }],
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-09",
            ar: "بوابة AT-29 (منع إغلاق OQ مع اختبار فاشل أو انحراف مفتوح) غير مفروضة في الواجهة: لا يوجد مسار إغلاق OQ؛ الانحراف المفتوح يظهر في القائمة فقط.",
            en: "The AT-29 gate (no OQ close with a failed test or an open deviation) is not enforced in the UI: there is no OQ close route; an open deviation is shown in the list only.",
          },
        ],
      }}
    />
  );
}
