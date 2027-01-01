// Shared definitions for the ten M14 report screens (Station 4C-3, DEC-89).
// Data comes from GET /api/v1/wf4/reports/{slug}, which calls the wf_report_* functions (0040). Role scope is enforced
// there; the page gate in lib/w1/pages.ts mirrors the same lists. CSV export uses the same route with ?format=csv.
// No server imports here: this file is safe to import from any module.
export type ReportScreen = { id: string; route: string; slug: string; fn: string };

export const REPORT_SCREENS: ReportScreen[] = [
  { id: "PG-RPT-INTAKE", route: "/rpt/intake", slug: "sample-intake", fn: "wf_report_sample_intake" },
  { id: "PG-RPT-STATUS", route: "/rpt/status", slug: "sample-status", fn: "wf_report_sample_status" },
  { id: "PG-RPT-TAT", route: "/rpt/tat", slug: "tat", fn: "wf_report_tat" },
  { id: "PG-RPT-OOS", route: "/rpt/oos", slug: "oos", fn: "wf_report_oos" },
  { id: "PG-RPT-QC", route: "/rpt/qc", slug: "qc", fn: "wf_report_qc" },
  { id: "PG-RPT-PRODUCTIVITY", route: "/rpt/productivity", slug: "productivity", fn: "wf_report_productivity" },
  { id: "PG-RPT-INSTR", route: "/rpt/instr", slug: "instrument-utilization", fn: "wf_report_instrument_utilization" },
  { id: "PG-RPT-REAGENT", route: "/rpt/reagent", slug: "reagent-consumption", fn: "wf_report_reagent_consumption" },
  { id: "PG-RPT-STABILITY", route: "/rpt/stability", slug: "stability", fn: "wf_report_stability" },
  { id: "PG-RPT-COA", route: "/rpt/coa", slug: "coa", fn: "wf_report_coa" },
];

/** Column labels for the report row keys. Unknown keys show the raw key. */
export const KEY_LABELS: Record<string, [string, string]> = {
  day: ["اليوم", "Day"],
  count: ["العدد", "Count"],
  status: ["الحالة", "Status"],
  avg_age_hours: ["متوسط العمر (ساعة)", "Average age (hours)"],
  phase: ["المرحلة", "Phase"],
  outcome: ["النتيجة", "Outcome"],
  analyst: ["المحلل", "Analyst"],
  results_entered: ["النتائج المدخلة", "Results entered"],
  transactions: ["عدد الحركات", "Transactions"],
  quantity_sum: ["مجموع الكمية", "Quantity sum"],
  type: ["النوع", "Type"],
};

export type ReportEnvelope = { report: string; provisional: boolean; note?: string; rows: Record<string, unknown>[] };
