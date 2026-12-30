// M10 lab execution (Station 3C-3): shared types and helpers for the PG-LES-* pages.
// Every value shown here comes from /api/v1 routes, which call the wf_* functions. The browser never reads tables.
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Assignment = { id: string; sample_id: string; test_id: string; analyst_id: string | null; instrument_id: string | null; created_at: string };
export type Run = {
  id: string; assignment_id: string; run_no: number; status: string | null; start: string | null; end: string | null;
  instrument_id: string | null; retest_of_run_id: string | null; retest_reason: string | null; retest_approved_at: string | null;
  created_at: string; result_count: number;
};
export type TestDef = { id: string; code: string; name: string; result_type: string; unit_id: string | null };
export type ResultRow = {
  id: string; run_id: string; test_code: string | null; test_name: string | null; value_numeric: number | null; value_text: string | null;
  qualifier: string | null; unit_id: string | null; result_display_value: string | null; rounding_applied: string | null;
  version_no: number | null; created_at: string;
};
export type Unit = { id: string; code: string; name: string };

export const short = (id: string | null | undefined) => (id ? id.slice(0, 8) : "—");
export const dashOr = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));

/** Bilingual message for a failed read. The code comes from the API (403/404/422/503 or a refusal code). */
export function LES_ERR(lang: "ar" | "en", what: string, code: string): string {
  const ar = lang === "ar";
  if (code === "FORBIDDEN_ROLE" || code === "FORBIDDEN") return ar ? `دورك لا يسمح بعرض ${what}.` : `Your role cannot view ${what}.`;
  if (code === "UNAUTHENTICATED") return ar ? "انتهت الجلسة. سجّل الدخول مجدداً." : "Your session expired. Sign in again.";
  if (code === "UNREACHABLE") return ar ? `تعذّر الوصول إلى ${what} الآن.` : `${what} is unreachable right now.`;
  return ar ? `تعذّر تحميل ${what} (${code}).` : `Could not load ${what} (${code}).`;
}

/** Owner label required on every result shown in the demo (file 15, AT-06). */
export const OWNER_LABEL = {
  ar: "معتمدة من المالك — غير مؤكدة من المختبر",
  en: "Owner-approved, not yet confirmed by the lab",
};

// Batch 2 shapes (Station 3C-3): ELN entries and steps, run documents, QC runs, deviations.
export type ElnStep = { step_no: number; content: string; recorded_at: string };
export type ElnEntry = { id: string; run_id: string; status: string | null; signed_at: string | null; created_at: string; steps: ElnStep[] };
export type RunDoc = { id: string; run_id: string; kind: string; title: string; content_hash: string; status: string | null; created_at: string };
export type QcRun = { id: string; run_id: string; qc_type: string; control_lot_id: string | null; outcome: string | null; reviewer: string | null; created_at: string };
export type Deviation = { id: string; quality_event_id: string | null; description: string; severity: string | null; status: string | null; created_at: string };
