/**
 * Items waiting for the laboratory (DEC-36 and the column review). Status is always PENDING_LAB until the lab replies.
 * Agent proposals are NOT lab answers. Source of truth: docs/LAB_REVIEW_REQUEST.md and docs/PROJECT_DECISIONS.md.
 */
export type LabItem = { id: string; title: { ar: string; en: string }; where: string; demo: { ar: string; en: string } | null };

export const LAB_ITEMS: LabItem[] = [
  { id: "A", title: { ar: "صلاحيات الأدوار الخمسة المشتقة (المدقق، مسؤول الأجهزة، مسؤول المخزون، منسق التدريب، مساعد الذكاء)", en: "Permissions for the five derived roles (Auditor, Instrument Officer, Inventory Officer, Training Coordinator, AI Service)" }, where: "DEC-36 · RBAC_MATRIX §4", demo: { ar: "الصلاحيات مطبقة في النسخة التجريبية كاقتراح، والأدوار غير مؤكدة.", en: "Applied in the Demo as a proposal; roles are not confirmed." } },
  { id: "B1", title: { ar: "التقريب (المنازل العشرية أو الأرقام المعنوية) لكل معامل", en: "Rounding (decimal places or significant figures) per parameter" }, where: "COLUMN_REVIEW_PLAN F1 · DEC-37", demo: { ar: "معامل تجريبي واحد بمنزلتين عشريتين (اقتراح بانتظار المختبر).", en: "One demo parameter uses 2 decimal places (proposal pending lab)." } },
  { id: "B2", title: { ar: "هل يُستخدم التقريب أم القيمة الكاملة في فحص المواصفة؟", en: "Whether the specification check uses the rounded or the full value" }, where: "LAB_REVIEW_REQUEST B.2", demo: null },
  { id: "C5", title: { ar: "قائمة أنواع النتائج في المختبر (رقمي، نصي، نجاح/فشل، قائمة)", en: "Result types used in the lab (numeric, text, pass/fail, list)" }, where: "DEC-42 (F3) · LAB_REVIEW_REQUEST C.5", demo: { ar: "أنواع مطبقة في النسخة التجريبية كاقتراح.", en: "Types applied in the Demo as a proposal." } },
  { id: "C6", title: { ar: "قوائم الحالات لـ28 عموداً حالة لا توجد لها قائمة في MBS", en: "Status lists for the 28 status columns with no list in MBS" }, where: "DEC-43 (F4) · LAB_REVIEW_REQUEST C.6", demo: null },
  { id: "F5", title: { ar: "قوائم القيم المسموحة لـ73 عموداً شبيهاً بالتعداد", en: "Allowed values for 73 enum-like columns" }, where: "DEC-44 (F5) · F5_ENUM_CLASSIFICATION.csv", demo: null },
  { id: "F6", title: { ar: "هل يرتبط control_lot_id في qc_runs بجدول reagent_lots؟", en: "Does qc_runs.control_lot_id refer to reagent_lots?" }, where: "DEC-45 (F6) · F6_ID_REFERENCES.csv", demo: null },
  { id: "F7", title: { ar: "الوحدات والدقة لتسعة أعمدة رقمية غير محددة", en: "Units and precision for nine unbounded numeric columns" }, where: "DEC-46 (F7) · F7_NUMERIC_PRECISION.csv", demo: null },
  { id: "D7", title: { ar: "قائمة الوحدات المعتمدة وتفضيل المختبر (جدول مرجعي أم عمود)", en: "Approved unit list and the lab's preference (reference table or column)" }, where: "DEC-47 (F8) · LAB_REVIEW_REQUEST D.7", demo: { ar: "النهج مطبق كمرجع وحدات؛ القائمة نفسها بانتظار المختبر.", en: "Reference-table approach applied; the list itself is pending lab." } },
];
