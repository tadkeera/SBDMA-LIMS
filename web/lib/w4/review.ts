// Shared types and labels for the M11 review screens (Station 4C-1, DEC-87). Data comes from /api/v1/wf4 reads
// (migration 0043). Writes go through /api/v1/wf4 POST routes; the database decides every refusal.
import { T } from "@/lib/w1/core";

export type Lang = "ar" | "en";
export type ReviewType = "TECHNICAL" | "QA" | "FINAL";
export type Stage = "REQUEST" | "TECH" | "QA" | "APPROVAL";

export type QueueRow = { sample_id: string; sample_no: string; sample_status: string; stage: Stage; open_oos: boolean; results_total: number };

export type ReviewResult = {
  result_id: string; test_code: string | null; test_name: string | null; parameter: string | null;
  value_display: string | null; value_numeric: number | null; value_text: string | null; version_no: number;
  created_by_me: boolean; approved_tech: boolean; approved_qa: boolean; approved_final: boolean; reviewed_by_me: boolean;
};
export type HistoryRow = { result_id: string; test_code: string | null; parameter: string | null; version_no: number; value_display: string | null; created_at: string };
export type ReviewRow = { review_id: string; result_id: string; review_type: ReviewType; decision: string; comments: string | null;
  signed_at: string; result_version: number; signature_id: string; reviewer_name: string };
export type SampleReview = {
  sample: { sample_id: string; sample_no: string; status: string; open_oos: boolean; version: number };
  results: ReviewResult[]; history: HistoryRow[]; reviews: ReviewRow[];
};

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Meaning shown in the signature and sent to the API. Fixed per review type (DB rule MEANING_MISMATCH). */
export const MEANING: Record<ReviewType, string> = { TECHNICAL: "Technical Review", QA: "Quality Approval", FINAL: "Final Approval" };
/** The database role that may sign each review type (wf_review_result). */
export const REVIEW_ROLE: Record<ReviewType, string> = { TECHNICAL: "TECH_REVIEWER", QA: "QA_OFFICER", FINAL: "AUTH_APPROVER" };
export const SIGN_ROLES = ["TECH_REVIEWER", "QA_OFFICER", "AUTH_APPROVER"];

export function stageLabel(lang: Lang, s: Stage): string {
  const m: Record<Stage, [string, string]> = {
    REQUEST: ["جاهز لطلب المراجعة الفنية", "Ready to request technical review"],
    TECH: ["المراجعة الفنية", "Technical review"],
    QA: ["مراجعة ضمان الجودة", "QA review"],
    APPROVAL: ["بانتظار الاعتماد النهائي", "Waiting for final approval"],
  };
  return T(lang, m[s][0], m[s][1]);
}

export function decisionLabel(lang: Lang, d: string): string {
  const m: Record<string, [string, string]> = {
    APPROVED_TECH: ["اعتماد فني", "Technical approval"],
    APPROVED_QA: ["اعتماد ضمان الجودة", "QA approval"],
    REJECTED_QA: ["رفض ضمان الجودة", "QA rejection"],
    APPROVED_FINAL: ["اعتماد نهائي", "Final approval"],
    RETURNED: ["إعادة للاختبار", "Returned to testing"],
  };
  return m[d] ? T(lang, m[d][0], m[d][1]) : d;
}

/** Link to the signature page for one result and one decision. The password is never placed in the URL. */
export function signHref(lang: string, sampleId: string, resultId: string, type: ReviewType, decision: string): string {
  return `/${lang}/rev/sign?sample=${sampleId}&result=${resultId}&type=${type}&decision=${decision}`;
}

/** Plain-text values only, so the page can show them without HTML. */
export const shortId = (id: string) => id.slice(0, 8);
