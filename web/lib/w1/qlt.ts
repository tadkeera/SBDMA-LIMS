// Shared types and vocabularies for the M06 quality screens (Station 3C-2). Values come from the DB functions named in each route.
export type OosCase = { id: string; quality_event_id: string; result_id: string | null; phase: string | null; root_cause: string | null; disposition: string | null; created_at: string };
export type InvAction = { id: string; oos_id: string; action_type: string; owner: string | null; due_date: string | null; outcome: string | null; created_at: string };
export type CapaAction = { id: string; deviation_id: string; action: string; owner_id: string | null; due_date: string | null; status: string | null; created_at: string };
export type QualityEvent = { id: string; type: string; sample_id: string | null; assignment_id: string | null; severity: string | null; status: string | null; created_at: string };
export type CalcVersion = { id: string; code: string; version_no: number; status: string | null; approved_at: string | null };
export type DeviationRow = { id: string; quality_event_id: string | null; description: string; severity: string | null; status: string | null; created_at: string };
export type SampleLite = { id: string; sample_no: string; status: string | null };
export type QcRunRow = { id: string; run_id: string; qc_type: string; control_lot_id: string | null; outcome: string | null; reviewer: string | null; created_at: string };

export const CAPA_STATUSES = ["In_Progress", "Pending_Verification", "Effective_Closed", "Ineffective", "Cancelled"] as const;
export const CAPA_EFF_STATUSES = ["Pending_Verification", "Effective_Closed", "Ineffective"] as const;
export const OOS_PHASES = ["Phase_II", "Closed"] as const;

export const QLT_NOTE = {
  ar: "بيانات تشغيلية من قاعدة البيانات. القيم والإجراءات معروضة كما هي، وتحتاج إلى تأكيد المختبر قبل الاعتماد الرسمي.",
  en: "Operational data from the database. Values and actions are shown as recorded, and they need lab confirmation before formal approval.",
};
export const capaLabel = (s: string | null | undefined) => (s ? s.replace(/_/g, " ") : "—");
