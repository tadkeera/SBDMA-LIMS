import ValScreen, { API, R, TEST_COLS, TEST_FIELDS, EVIDENCE_FIELDS, DEVIATION_FIELDS, DEVIATION_COLS } from "@/components/w6/ValScreen";

// PG-VAL-PQ (M21, Station 6C-3). PQ test cases (performance in the lab), approval (SoD), evidence and deviations.
export default function ValPqPage() {
  return (
    <ValScreen
      config={{
        route: "/val/pq",
        lists: [
          {
            title: { ar: "حالات اختبار PQ", en: "PQ test cases" },
            endpoint: `${API}/tests?phase=PQ`,
            empty: { ar: "لا توجد حالات اختبار PQ معتمدة وجاهزة للتنفيذ بعد.", en: "No PQ test cases are approved and ready to run yet." },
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
            title: { ar: "تسجيل نتيجة حالة PQ", en: "Record a PQ result" },
            endpoint: `${API}/tests`,
            roles: R.testSave,
            submit: { ar: "تسجيل النتيجة", en: "Record result" },
            fields: TEST_FIELDS("PQ"),
          },
          {
            title: { ar: "اعتماد نتيجة PQ", en: "Approve a PQ result" },
            endpoint: `${API}/tests/{id}/approve`,
            roles: R.testApprove,
            pathParam: { label: { ar: "معرّف الاختبار للاعتماد", en: "Test ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنفّذ اعتماد تنفيذه (SoD).", en: "The executor cannot approve their own execution (SoD)." },
          },
          {
            title: { ar: "رفع دليل PQ (بصمة SHA-256)", en: "Register PQ evidence (SHA-256)" },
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
            id: "GAP-6C3-16",
            ar: "صفحة PQ مسموحة لـ ANALYST وTECH_REVIEWER وAUTH_APPROVER في CSV، لكن قائمة الانحرافات (wf6_val_deviation_list) تقبل QA_OFFICER وSUPER_ADMIN وDEPT_MANAGER وLAB_DIRECTOR وAUDITOR فقط: تظهر رسالة تعذّر التحميل في قسم الانحرافات لهؤلاء. لم تُغيَّر القاعدة.",
            en: "PG-VAL-PQ is allowed to ANALYST, TECH_REVIEWER and AUTH_APPROVER in the CSV, but the deviation list (wf6_val_deviation_list) accepts only QA_OFFICER, SUPER_ADMIN, DEPT_MANAGER, LAB_DIRECTOR and AUDITOR: those roles see a could-not-load message in the deviations section. The database was not changed.",
          },
          {
            id: "GAP-6C3-10",
            ar: "بوابة OQ قبل PQ (AT-29 وDEC-07) غير مفروضة في الواجهة: الاعتماد والتنفيذ مساران مستقلان في القاعدة.",
            en: "The OQ-before-PQ gate (AT-29 and DEC-07) is not enforced in the UI: approval and execution are separate paths in the database.",
          },
        ],
      }}
    />
  );
}
