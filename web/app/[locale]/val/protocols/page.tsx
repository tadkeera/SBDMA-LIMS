import ValScreen, { API, R, TEST_COLS, TEST_FIELDS } from "@/components/w6/ValScreen";

// PG-VAL-PROTOCOLS (M21, Station 6C-3). Protocols are stored as test rows with a protocol_id in the form PHASE:ref (for example IQ:SBDMA-LIMS-01).
// Approved protocol content is immutable in the database (TEST_APPROVED_IMMUTABLE).
export default function ValProtocolsPage() {
  return (
    <ValScreen
      config={{
        route: "/val/protocols",
        lists: [
          {
            title: { ar: "بروتوكولات وحالات الاختبار", en: "Protocols and test cases" },
            endpoint: `${API}/tests`,
            empty: { ar: "لا توجد بروتوكولات اختبار تحقق معرّفة لهذا المشروع بعد.", en: "No validation test protocols are defined for this project yet." },
            cols: TEST_COLS,
          },
        ],
        writes: [
          {
            title: { ar: "حفظ حالة اختبار في بروتوكول", en: "Save a test case in a protocol" },
            endpoint: `${API}/tests`,
            roles: R.testSave,
            submit: { ar: "حفظ حالة الاختبار", en: "Save test case" },
            note: { ar: "تُخزَّن المرجع بالصيغة «المرحلة:المرجع» (مثل IQ:SBDMA-LIMS-01) تلقائياً.", en: "The reference is stored as \"phase:ref\" (for example IQ:SBDMA-LIMS-01) automatically." },
            fields: TEST_FIELDS(),
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-PROTOCOL-DOCTYPE",
            ar: "لا يوجد نوع مستند بروتوكول نصي منفصل: قيد doc_type يقبل URS وFS وDS وVSR فقط (DEC-60). تُدار البروتوكولات كحالات اختبار بمرجع protocol_id، ولم يُوسَّع النوع (لا هجرة جديدة).",
            en: "There is no separate protocol document type: doc_type accepts only URS, FS, DS and VSR (DEC-60). Protocols are managed as test cases with a protocol_id; the type was not widened (no new migration).",
          },
          {
            id: "GAP-6C3-05",
            ar: "الاعتماد المسبق للبروتوكول قبل التنفيذ غير مدعوم: اعتماد الاختبار يتطلب Pass أو Fail، فلا يمكن اعتماد حالة مخططة قبل تنفيذها.",
            en: "Pre-execution approval of a protocol is not supported: test approval requires Pass or Fail, so a planned case cannot be approved before it runs.",
          },
        ],
      }}
    />
  );
}
