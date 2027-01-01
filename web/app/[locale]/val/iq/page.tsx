import ValScreen, { API, R, TEST_COLS, TEST_FIELDS, EVIDENCE_FIELDS, DEVIATION_FIELDS, DEVIATION_COLS } from "@/components/w6/ValScreen";

// PG-VAL-IQ (M21, Station 6C-3). IQ test cases (validation_tests with phase IQ), registration, approval (SoD), evidence and deviations.
export default function ValIqPage() {
  return (
    <ValScreen
      config={{
        route: "/val/iq",
        lists: [
          {
            title: { ar: "حالات اختبار IQ", en: "IQ test cases" },
            endpoint: `${API}/tests?phase=IQ`,
            empty: { ar: "لا توجد حالات اختبار IQ معتمدة وجاهزة للتنفيذ بعد.", en: "No IQ test cases are approved and ready to run yet." },
            cols: TEST_COLS,
          },
          {
            title: { ar: "الانحرافات", en: "Deviations" },
            endpoint: `${API}/deviations`,
            empty: { ar: "لا توجد انحرافات مسجلة.", en: "No deviations are recorded." },
            cols: DEVIATION_COLS,
          },
        ],
        writes: [
          {
            title: { ar: "تسجيل نتيجة حالة IQ", en: "Record an IQ result" },
            endpoint: `${API}/tests`,
            roles: R.testSave,
            submit: { ar: "تسجيل النتيجة", en: "Record result" },
            fields: TEST_FIELDS("IQ"),
          },
          {
            title: { ar: "اعتماد نتيجة IQ", en: "Approve an IQ result" },
            endpoint: `${API}/tests/{id}/approve`,
            roles: R.testApprove,
            pathParam: { label: { ar: "معرّف الاختبار للاعتماد", en: "Test ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنفّذ اعتماد تنفيذه (SoD).", en: "The executor cannot approve their own execution (SoD)." },
          },
          {
            title: { ar: "رفع دليل IQ (بصمة SHA-256)", en: "Register IQ evidence (SHA-256)" },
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
        ],
        gaps: [
          {
            id: "GAP-6C3-08",
            ar: "تنفيذ IQ لا يتحقق من أن المُنفّذ هو المخوَّل في الخطة: القاعدة تفرض الأدوار وSoD عند الاعتماد فقط (0059).",
            en: "The IQ run does not check that the executor is the one authorized in the plan: the database enforces roles, and SoD at approval only (0059).",
          },
        ],
      }}
    />
  );
}
