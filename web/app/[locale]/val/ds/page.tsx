import ValScreen, { API, R, DOC_COLS } from "@/components/w6/ValScreen";

// PG-VAL-DS (M21, Station 6C-3). DS documents (design specification), approval (SoD) and design-ref trace links.
export default function ValDsPage() {
  return (
    <ValScreen
      config={{
        route: "/val/ds",
        lists: [
          {
            title: { ar: "وثائق DS", en: "DS documents" },
            endpoint: `${API}/documents?doc_type=DS`,
            empty: { ar: "لا توجد مواصفات تصميم (DS) مسجلة لهذا المشروع بعد.", en: "No design specifications (DS) are registered for this project yet." },
            cols: DOC_COLS,
          },
        ],
        writes: [
          {
            title: { ar: "حفظ وثيقة DS", en: "Save a DS document" },
            endpoint: `${API}/documents`,
            roles: R.docSave,
            hidden: { doc_type: "DS" },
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
            title: { ar: "اعتماد وثيقة DS", en: "Approve a DS document" },
            endpoint: `${API}/documents/{id}/approve`,
            roles: R.docApprove,
            pathParam: { label: { ar: "معرّف الوثيقة للاعتماد", en: "Document ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنشئ اعتماد وثيقته (SoD).", en: "The creator cannot approve their own document (SoD)." },
          },
          {
            title: { ar: "ربط مرجع تصميم ببند متطلب", en: "Link a design reference to a requirement" },
            endpoint: `${API}/trace-links`,
            roles: R.traceAdd,
            submit: { ar: "إضافة الرابط", en: "Add link" },
            fields: [
              { name: "requirement_id", label: { ar: "معرّف المتطلب (UUID)", en: "Requirement ID (UUID)" }, required: true, dir: "ltr" },
              { name: "design_ref", label: { ar: "مرجع التصميم (مثل RLS أو API)", en: "Design reference (e.g. RLS or API)" }, required: true, dir: "ltr" },
            ],
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-15",
            ar: "CSV يذكر AUTH_APPROVER وLAB_DIRECTOR لاعتماد الوثائق، لكن القاعدة (wf6_val_document_approve) تقيّد اعتماد غير VSR بـ QA_OFFICER فقط. الواجهة تتبع القاعدة؛ التفاوت موثّق ولم تُغيَّر الهجرات.",
            en: "The CSV lists AUTH_APPROVER and LAB_DIRECTOR for approving documents, but the database (wf6_val_document_approve) allows only QA_OFFICER for non-VSR documents. The UI follows the database; the difference is recorded and no migration was changed.",
          },
          {
            id: "GAP-6C3-04",
            ar: "تغيير تصميمي مؤثر بعد تجميد DS يستلزم Change Control (AT-28): لا يوجد ربط واجهة بين تعديل DS المعتمد وطلب التغيير.",
            en: "A design change after DS is frozen requires Change Control (AT-28): there is no UI link between editing an approved DS and a change request.",
          },
        ],
      }}
    />
  );
}
