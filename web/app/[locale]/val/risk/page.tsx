import ValScreen, { API, R, ID_COL, CLASS_OPTS, TEST_LEVEL_OPTS } from "@/components/w6/ValScreen";

// PG-VAL-RISK (M21, Station 6C-3). FMEA risk assessments per requirement (RPN = severity x probability x detectability).
// Approval requires a different user than the assessor (SoD in wf6_val_risk_approve).
export default function ValRiskPage() {
  return (
    <ValScreen
      config={{
        route: "/val/risk",
        lists: [
          {
            title: { ar: "تقييمات المخاطر (FMEA)", en: "Risk assessments (FMEA)" },
            endpoint: `${API}/risks`,
            empty: { ar: "لا توجد بنود مخاطرة مقيّمة لهذا المشروع بعد.", en: "No risks have been assessed for this project yet." },
            cols: [
              { key: "validation_requirement_id", label: { ar: "المتطلب", en: "Requirement" }, ltr: true },
              { key: "hazard_description", label: { ar: "الخطر", en: "Hazard" } },
              { key: "severity", label: { ar: "الخطورة", en: "Severity" }, ltr: true },
              { key: "probability", label: { ar: "الاحتمالية", en: "Probability" }, ltr: true },
              { key: "detectability", label: { ar: "قابلية الاكتشاف", en: "Detectability" }, ltr: true },
              { key: "rpn", label: { ar: "RPN", en: "RPN" }, ltr: true },
              { key: "initial_risk_class", label: { ar: "الفئة الأولية", en: "Initial class" }, ltr: true },
              { key: "required_test_level", label: { ar: "مستوى الاختبار", en: "Test level" }, ltr: true },
              { key: "residual_risk_class", label: { ar: "الفئة المتبقية", en: "Residual class" }, ltr: true },
              { key: "approved_at", label: { ar: "تاريخ الاعتماد", en: "Approved at" }, ltr: true },
              ID_COL,
            ],
          },
        ],
        writes: [
          {
            title: { ar: "حفظ تقييم مخاطر", en: "Save a risk assessment" },
            endpoint: `${API}/risks`,
            roles: R.riskSave,
            submit: { ar: "حفظ التقييم", en: "Save assessment" },
            fields: [
              { name: "id", label: { ar: "معرّف التقييم للتحديث (اختياري)", en: "Assessment ID to update (optional)" }, dir: "ltr" },
              { name: "requirement_id", label: { ar: "معرّف المتطلب (UUID)", en: "Requirement ID (UUID)" }, required: true, dir: "ltr" },
              { name: "hazard", label: { ar: "وصف الخطر", en: "Hazard description" }, required: true },
              { name: "severity", label: { ar: "الخطورة (1-5)", en: "Severity (1-5)" }, type: "number", required: true, dir: "ltr" },
              { name: "probability", label: { ar: "الاحتمالية (1-5)", en: "Probability (1-5)" }, type: "number", required: true, dir: "ltr" },
              { name: "detectability", label: { ar: "قابلية الاكتشاف (1-5)", en: "Detectability (1-5)" }, type: "number", required: true, dir: "ltr" },
              { name: "initial_class", label: { ar: "الفئة الأولية", en: "Initial class" }, type: "select", required: true, options: CLASS_OPTS },
              { name: "mitigation", label: { ar: "ضوابط التخفيف", en: "Mitigation controls" }, required: true },
              { name: "required_test_level", label: { ar: "مستوى الاختبار المطلوب", en: "Required test level" }, type: "select", required: true, options: TEST_LEVEL_OPTS },
              { name: "residual_class", label: { ar: "الفئة المتبقية", en: "Residual class" }, type: "select", required: true, options: CLASS_OPTS },
            ],
          },
          {
            title: { ar: "اعتماد تقييم مخاطر", en: "Approve a risk assessment" },
            endpoint: `${API}/risks/{id}/approve`,
            roles: R.riskApprove,
            pathParam: { label: { ar: "معرّف التقييم للاعتماد", en: "Assessment ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمقيِّم اعتماد تقييمه بنفسه (SoD).", en: "The assessor cannot approve their own assessment (SoD)." },
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-06",
            ar: "تفاصيل FMEA الملحقة (GAP-02) وقاعدة AT-27 لكل متطلب عالي المخاطرة (ربط OQ/PQ صريح) غير مفروضة في الواجهة؛ تظهر في PG-VAL-TRACE كفجوة تغطية.",
            en: "The attached FMEA detail (GAP-02) and the AT-27 rule for high-risk requirements (an explicit OQ/PQ link) are not enforced in the UI; they appear as coverage gaps on PG-VAL-TRACE.",
          },
        ],
      }}
    />
  );
}
