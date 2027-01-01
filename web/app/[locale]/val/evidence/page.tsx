import ValScreen, { API, R, EVIDENCE_FIELDS, ID_COL } from "@/components/w6/ValScreen";

// PG-VAL-EVIDENCE (M21, Station 6C-3). Evidence is append-only (DEC-09). file_id must reference a real row in documents (FK).
// The file list comes from /api/v1/wf6/validation/files (6D-FIX, GAP-6C3-17), so LAB_DIRECTOR can pick a valid file_id.
export default function ValEvidencePage() {
  return (
    <ValScreen
      config={{
        route: "/val/evidence",
        lists: [
          {
            title: { ar: "أدلة التحقق", en: "Validation evidence" },
            endpoint: `${API}/evidence`,
            empty: { ar: "لا توجد أدلة تحقق مرفوعة لهذا المشروع/الاختبار بعد.", en: "No validation evidence has been registered for this project or test yet." },
            cols: [
              { key: "validation_test_id", label: { ar: "الاختبار", en: "Test" }, ltr: true },
              { key: "file_id", label: { ar: "الملف", en: "File" }, ltr: true },
              { key: "checksum", label: { ar: "بصمة SHA-256", en: "SHA-256" }, ltr: true },
              { key: "captured_at", label: { ar: "تاريخ الالتقاط", en: "Captured at" }, ltr: true },
              { key: "captured_by", label: { ar: "الملتقط", en: "Captured by" }, ltr: true },
              ID_COL,
            ],
          },
          {
            title: { ar: "الملفات المتاحة للتحقق", en: "Files available for validation" },
            endpoint: "/api/v1/wf6/validation/files",
            empty: { ar: "لا توجد ملفات مسجلة.", en: "No files are registered." },
            cols: [
              { key: "title", label: { ar: "العنوان", en: "Title" } },
              { key: "type", label: { ar: "النوع", en: "Type" }, ltr: true },
              { key: "version_label", label: { ar: "النسخة", en: "Version" }, ltr: true },
              { key: "status", label: { ar: "الحالة", en: "Status" }, ltr: true },
              ID_COL,
            ],
          },
        ],
        writes: [
          {
            title: { ar: "تسجيل دليل", en: "Register evidence" },
            endpoint: `${API}/evidence`,
            roles: R.evidence,
            submit: { ar: "تسجيل الدليل", en: "Register evidence" },
            fields: EVIDENCE_FIELDS,
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-17",
            ar: "قائمة الملفات المتاحة في documents (wf5) لا تقبل LAB_DIRECTOR، فيظهر لهذا الدور تعذّر التحميل في هذا القسم فقط؛ قائمة الأدلة تعمل. لم تُغيَّر القاعدة.",
            en: "The available-files list from documents (wf5) does not accept LAB_DIRECTOR, so only that section shows a could-not-load message for this role; the evidence list works. The database was not changed.",
          },
          {
            id: "GAP-6C3-11",
            ar: "صفحة الأدلة مقيّدة بالأدوار المعتمدة في CSV (SUPER_ADMIN وQA_OFFICER وLAB_DIRECTOR وAUDITOR)، بينما تقبل القاعدة تسجيل الدليل لمنفّذي الاختبار أيضاً. لم تُغيَّر الصفحة؛ التفاوت موثّق.",
            en: "The evidence page is limited to the CSV-approved roles (SUPER_ADMIN, QA_OFFICER, LAB_DIRECTOR, AUDITOR), while the database also accepts test executors. The page was not changed; the gap is recorded.",
          },
          {
            id: "GAP-6C3-12",
            ar: "بصمة SHA-256 تُدخل يدوياً وتُتحقَّق صيغتها (64 خانة سداسية) في الخادم؛ لا يوجد رفع ملف ثنائي ولا حساب خادمي للبصمة في هذه الحزمة.",
            en: "The SHA-256 is entered by hand and its format is checked on the server (64 hex characters); there is no binary file upload and no server-side hashing in this station.",
          },
        ],
      }}
    />
  );
}
