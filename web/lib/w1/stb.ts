// Shared types and vocabularies for the M09 stability screens (Station 3C-5, migration 0038 read RPCs).
// Trends and reports are derived and PROVISIONAL (GAP-11). Derived roles await lab confirmation (DEC-36); no approve_sign (DEC-58).
export type StbProtocol = { id: string; protocol_code: string; title: string; study_type: string | null; version_label: string | null; status: string; document_id: string | null; approved_at: string | null; created_at: string; version: number; study_count: number };
export type StbStudy = { id: string; status: string; product_id: string | null; batch_id: string | null; protocol_uuid: string | null; version: number; created_at: string; protocol_code: string | null; protocol_version: string | null; protocol_status: string | null; product_code: string | null; batch_no: string | null; timepoint_count: number; pulled_count: number };
export type StbChamber = { id: string; chamber_code: string; name: string | null; status: string; temp_target_c: number; temp_tolerance_c: number; rh_target_pct: number; rh_tolerance_pct: number; instrument_id: string | null; version: number; updated_at: string };
export type StbCondition = { id: string; code: string; label_en: string | null; ich_zone: string | null; temp_c: number | null; rh_pct: number | null; chamber_id: string | null; is_active: boolean; version: number; chamber_code: string | null };
export type StbTimepoint = { id: string; study_id: string; target: string; status: string; chamber_id: string | null; condition_uuid: string | null; sample_id: string | null; actual_date: string | null; pulled_at: string | null; version: number; created_at: string; chamber_code: string | null; condition_code: string | null };
export type StbBatch = { id: string; batch_no: string; mfg_date: string | null; expiry_date: string | null; product_code: string | null; study_count: number };
export type StbScheduleRow = { id: string; study_id: string; target: string; status: string; created_at: string; study_status: string; protocol_code: string | null; batch_no: string | null; chamber_code: string | null; condition_code: string | null };
export type StbPullCandidate = { id: string; sample_no: string; status: string; type: string | null };
export type StbResultRow = { timepoint_id: string; target: string; pulled_at: string | null; sample_id: string | null; assignment_id: string; run_no: number | null; run_status: string | null; result_id: string; parameter: string; value_numeric: number | null; value_text: string | null; result_display_value: string | null; test_code: string | null; unit_code: string | null };
export type StbTrend = { test_code: string | null; parameter: string; unit_code: string | null; points: { timepoint: string; pulled_at: string | null; value: number | null; run_status: string | null }[]; point_count: number };
export type StbReport = { study_id: string; study_status: string; protocol_code: string | null; protocol_status: string | null; batch_no: string | null; product_code: string | null; timepoints_total: number; timepoints_scheduled: number; timepoints_pulled: number; last_pulled_at: string | null; results_numeric: number; approval: string; rule_status: string };

// Study types: the DB CHECK stability_protocols_study_type_check (verified 2026-12-31).
export const STUDY_TYPES = ["LONG_TERM", "ACCELERATED", "INTERMEDIATE", "IN_USE", "PHOTOVALIDATION", "OTHER"] as const;
export const PROTOCOL_STATUSES = ["Draft", "Under_Review", "Approved", "Effective", "Superseded", "Obsolete"] as const;
export const CHAMBER_STATUSES = ["Active", "Excursion", "Maintenance", "Out_Of_Service", "Retired"] as const;
export const stbLabel = (s: string | null | undefined) => (s ? s.replace(/_/g, " ") : "—");

export const STB_NOTE = {
  ar: "قواعد الثباتية مؤقتة (GAP-11، PROVISIONAL): لا يُحسب هنا عمر افتراضي معتمد. الاعتماد النهائي للتقارير مؤجل إلى الموجة 4 (M11/M12). الأدوار المشتقة بانتظار تأكيد المختبر (DEC-36)، ولا يوجد اعتماد توقيعي لها (DEC-58)، ولا حذف مادي (DEC-09). الوحدات من جدول units_of_measure فقط.",
  en: "Stability rules are provisional (GAP-11, PROVISIONAL): no approved shelf life is computed here. Report approval is deferred to Wave 4 (M11/M12). Derived roles await lab confirmation (DEC-36), have no approve_sign (DEC-58), and nothing is physically deleted (DEC-09). Units come only from units_of_measure.",
};
