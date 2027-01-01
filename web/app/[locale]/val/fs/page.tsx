import ValScreen, { API, R, DOC_COLS } from "@/components/w6/ValScreen";

// PG-VAL-FS (M21, Station 6C-3). FS documents, approval (separate approver, SoD) and trace links to URS requirements.
export default function ValFsPage() {
  return (
    <ValScreen
      config={{
        route: "/val/fs",
        lists: [
          {
            title: { ar: "وثائق FS", en: "FS documents" },
            endpoint: `${API}/documents?doc_type=FS`,
            empty: { ar: "لا توجد وثائق مواصفات وظيفية (FS) مضافة لهذا المشروع بعد.", en: "No functional specifications (FS) have been added for this project yet." },
            cols: DOC_COLS,
          },
        ],
        writes: [
          {
            title: { ar: "حفظ وثيقة FS", en: "Save an FS document" },
            endpoint: `${API}/documents`,
            roles: R.docSave,
            hidden: { doc_type: "FS" },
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
            title: { ar: "اعتماد وثيقة FS", en: "Approve an FS document" },
            endpoint: `${API}/documents/{id}/approve`,
            roles: R.docApprove,
            pathParam: { label: { ar: "معرّف الوثيقة للاعتماد", en: "Document ID to approve" }, placeholder: "UUID" },
            submit: { ar: "اعتماد", en: "Approve" },
            note: { ar: "لا يجوز للمنشئ اعتماد وثيقته (SoD).", en: "The creator cannot approve their own document (SoD)." },
          },
          {
            title: { ar: "ربط FS بمتطلب URS", en: "Link FS to a URS requirement" },
            endpoint: `${API}/trace-links`,
            roles: R.traceAdd,
            submit: { ar: "إضافة الرابط", en: "Add link" },
            fields: [
              { name: "requirement_id", label: { ar: "معرّف متطلب URS (UUID)", en: "URS requirement ID (UUID)" }, required: true, dir: "ltr" },
              { name: "design_ref", label: { ar: "مرجع المواصفة الوظيفية", en: "FS reference" }, dir: "ltr" },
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
            id: "GAP-6C3-03",
            ar: "الواجهة لا تفحص حالة URS قبل الربط: قبول الربط بمتطلب غير معتمد متروك لقاعدة البيانات، وغير مُتحقَّق منه في هذه الحزمة.",
            en: "The UI does not check the URS status before linking: accepting a link to an unapproved requirement is left to the database and was not verified in this station.",
          },
        ],
      }}
    />
  );
}
