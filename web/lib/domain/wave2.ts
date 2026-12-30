// Wave 2 domain rules for the /api/v1 routes (Station 2B). The database decides (migrations 0020 and 0021).
// This module only maps the database's answers to HTTP and holds the evidence-kind rules, so each route stays thin.
//
// Refusals: the gate RPCs (wf_assign_test, wf_start_test_run, wf_decide_method_auth, wf_record_competency,
// wf_request_method_auth, wf_grant_instrument_auth, wf_update_department) return {ok:false, code} instead of raising,
// because the refusal audit row must survive. The API turns that answer into an HTTP status here. It never returns 200 for a refusal.

/** HTTP status for each refusal code. 403: role, scope or separation of duties. 409: state or version conflict. 422: gate failed. */
const REFUSAL: Readonly<Record<string, { status: 403 | 409 | 422; message: string }>> = {
  SELF_AUTHORIZATION: { status: 403, message: "A user cannot authorize themselves." },
  SELF_ASSESSMENT: { status: 403, message: "A user cannot assess their own competency." },
  FOUR_EYES: { status: 403, message: "The approver must be a different person from the requester." },
  NOT_ASSIGNED_TO_CALLER: { status: 403, message: "This test is not assigned to you." },
  DEPT_SCOPE_MISMATCH: { status: 403, message: "Your department role does not cover this department." },
  ALREADY_ASSIGNED: { status: 409, message: "This test is already assigned to the sample." },
  SAMPLE_NOT_ASSIGNABLE: { status: 409, message: "The sample is not in a state that accepts assignments." },
  SAMPLE_NOT_ASSIGNED_STATE: { status: 409, message: "The sample is not in the Assigned state." },
  NOT_PENDING: { status: 409, message: "This request has already been decided." },
  SPEC_VERSION_NOT_APPROVED: { status: 422, message: "The specification version is not approved or not in effect." },
  METHOD_VERSION_NOT_EFFECTIVE: { status: 422, message: "The method version is not Effective or not in effect." },
  METHOD_NOT_FOR_TEST: { status: 422, message: "The method version does not belong to this test." },
  USER_NOT_ACTIVE: { status: 422, message: "The analyst account is not active." },
  COMPETENCY_NOT_CURRENT: { status: 422, message: "No current COMPETENT assessment for this analyst." },
  METHOD_AUTH_MISSING: { status: 422, message: "The analyst has no active authorization for this method version." },
  INSTRUMENT_AUTH_MISSING: { status: 422, message: "The analyst has no active authorization for this instrument." },
  INSTRUMENT_NOT_FOUND: { status: 422, message: "Instrument not found." },
  INSTRUMENT_UNAVAILABLE: { status: 422, message: "The instrument is retired, out of service or under maintenance." },
  CALIBRATION_MISSING: { status: 422, message: "The instrument has no calibration record." },
  CALIBRATION_FAILED: { status: 422, message: "The last calibration of this instrument failed." },
  CALIBRATION_EXPIRED: { status: 422, message: "The calibration of this instrument has expired." },
  MANAGER_NOT_ACTIVE: { status: 422, message: "The department manager account is not active." },
  DUPLICATE_BATCH: { status: 409, message: "A batch with this number already exists for this product." },
  DUPLICATE_COURSE: { status: 409, message: "A training course with this code already exists." },
  DUPLICATE_CODE: { status: 409, message: "This code is already used by another requester." },
  VERSION_CONFLICT: { status: 409, message: "The record was changed by someone else. Reload and try again." },
  APPROVAL_REQUIRES_QA: { status: 403, message: "Only QA_OFFICER can approve a matrix link." },
};

export function refusalStatus(code: string): number {
  return REFUSAL[code]?.status ?? 422;
}

export function refusalMessage(code: string): string {
  return REFUSAL[code]?.message ?? "The request was refused by a business rule.";
}

/** True when the RPC answered with a refusal (ok:false). */
export function isRefusal(data: unknown): data is { ok: false; code: string } {
  return typeof data === "object" && data !== null && (data as { ok?: unknown }).ok === false;
}

/**
 * Evidence kinds for Wave 2 (M07, M13, M05). Each kind has one role and one storage folder.
 * The route checks the role before uploading (so no orphan object is left for a refused role). The database checks it again
 * in wf_register_evidence and in the storage policy (migration 0021), so this table is never the only control.
 */
export const EVIDENCE_KINDS = {
  CALIBRATION_CERT: { role: "INSTRUMENT_OFFICER", folder: "calibration_cert" },
  TRAINING_RECORD: { role: "TRAINING_COORDINATOR", folder: "training_record" },
  SOP: { role: "QA_OFFICER", folder: "sop" },
} as const;

export type EvidenceKind = keyof typeof EVIDENCE_KINDS;

export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_TYPES: Readonly<Record<string, string>> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

/** ISO 3166-1 alpha-2 shape (PG-PRD-MANUF). Only the shape is checked here; the code list is not invented. */
export const COUNTRY_CODE_RE = /^[A-Z]{2}$/;
