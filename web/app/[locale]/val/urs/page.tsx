import ValScreen, { API, R, DOC_COLS, ID_COL, CLASS_OPTS } from "@/components/w6/ValScreen";

// PG-VAL-URS (M21, Station 6C-3). Documents with doc_type URS and their requirements, via /api/v1/wf6/validation/.
export default function ValUrsPage() {
  return (
    <ValScreen
      config={{
        route: "/val/urs",
        lists: [
          {
            title: { ar: "وثائق URS", en: "URS documents" },
            endpoint: `${API}/documents?doc_type=URS`,
            empty: { ar: "لا توجد وثائق URS لهذا المشروع بعد.", en: "No URS documents exist yet." },
            cols: DOC_COLS,
          },
          {
            title: { ar: "بنود المتطلبات", en: "Requirements" },
            endpoint: `${API}/requirements`,
            empty: { ar: "لا توجد بنود URS مسجلة بعد. أضف متطلباً من النموذج أدناه.", en: "No URS requirements are recorded yet. Add one with the form below." },
            cols: [
              { key: "requirement_text", label: { ar: "نص المتطلب", en: "Requirement" } },
              { key: "risk_level", label: { ar: "مستوى المخاطرة", en: "Risk level" }, ltr: true },
              { key: "source_ref", label: { ar: "المصدر المرجعي", en: "Source ref" }, ltr: true },
              { key: "validation_doc_id", label: { ar: "الوثيقة", en: "Document" }, ltr: true },
              ID_COL,
            ],
          },
        ],
        writes: [
          {
            title: { ar: "حفظ وثيقة URS", en: "Save a URS document" },
            endpoint: `${API}/documents`,
            roles: R.docSave,
            hidden: { doc_type: "URS" },
            submit: { ar: "حفظ الوثيقة", en: "Save document" },
            fields: [
              { name: "id", label: { ar: "معرّف الوثيقة للتحديث (اختياري)", en: "Document ID to update (optional)" }, dir: "ltr" },
              { name: "project_id", label: { ar: "معرّف المشروع (UUID)", en: "Project ID (UUID)" }, required: true, dir: "ltr" },
              { name: "version_label", label: { ar: "رقم النسخة", en: "Version label" }, required: true, dir: "ltr" },
              { name: "status", label: { ar: "الحالة (اختياري)", en: "Status (optional)" }, dir: "ltr" },
              { name: "document_id", label: { ar: "معرّف الملف في documents (اختياري)", en: "File ID in documents (optional)" }, dir: "ltr" },
            ],
          },
          {
            title: { ar: "حفظ بند متطلب", en: "Save a requirement" },
            endpoint: `${API}/requirements`,
            roles: R.reqSave,
            submit: { ar: "حفظ المتطلب", en: "Save requirement" },
            fields: [
              { name: "id", label: { ar: "معرّف المتطلب للتحديث (اختياري)", en: "Requirement ID to update (optional)" }, dir: "ltr" },
              { name: "doc_id", label: { ar: "معرّف وثيقة URS (UUID)", en: "URS document ID (UUID)" }, required: true, dir: "ltr" },
              { name: "requirement_text", label: { ar: "نص المتطلب", en: "Requirement text" }, required: true },
              { name: "risk_level", label: { ar: "مستوى المخاطرة", en: "Risk level" }, type: "select", required: true, options: CLASS_OPTS },
              { name: "source_ref", label: { ar: "المصدر المرجعي (اختياري)", en: "Source ref (optional)" }, dir: "ltr" },
            ],
          },
          {
            title: { ar: "اعتماد وثيقة URS", en: "Approve a URS document" },
            endpoint: `${API}/documents/{id}/approve`,
            roles: R.docApprove,
            pathParam: { label: { ar: "معرّف الوثيقة للاعتماد", en: "Document ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنشئ اعتماد وثيقته (SoD).", en: "The creator cannot approve their own document (SoD)." },
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-15",
            ar: "CSV يذكر AUTH_APPROVER وLAB_DIRECTOR لاعتماد الوثائق، لكن القاعدة (wf6_val_document_approve) تقيّد اعتماد غير VSR بـ QA_OFFICER فقط. الواجهة تتبع القاعدة؛ التفاوت موثّق ولم تُغيَّر الهجرات.",
            en: "The CSV lists AUTH_APPROVER and LAB_DIRECTOR for approving documents, but the database (wf6_val_document_approve) allows only QA_OFFICER for non-VSR documents. The UI follows the database; the difference is recorded and no migration was changed.",
          },
          {
            id: "GAP-6C3-02",
            ar: "تعديل URS بعد الاعتماد يُرفض بقاعدة القاعدة (DOCUMENT_APPROVED_IMMUTABLE)، لكن لا يوجد مسار واجهة مرتبط بـ Change Control (AT-28).",
            en: "Editing a URS after approval is refused by the database (DOCUMENT_APPROVED_IMMUTABLE), but there is no UI path tied to Change Control (AT-28).",
          },
        ],
      }}
    />
  );
}
