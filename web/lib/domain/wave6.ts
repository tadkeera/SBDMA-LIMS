// Wave 6 station 6B domain rules (DEC-105): refusal status table, safe error codes and input schemas.
// Rules from the owner file (37): every refusal maps to 403, 409 or 422, never 200. Raw PostgreSQL text never reaches
// the client: only a whitelisted code and a fixed message leave the server. This file holds no service-role logic.
import { z } from "zod";

/** Refusal statuses returned in jsonb by the 0049/0053/0054 functions (status !== success). */
export const REFUSAL_STATUS_HTTP: Record<string, number> = {
  NOT_OWNER: 403,
  SELF_APPROVAL_FORBIDDEN: 403,
  DEVICE_NOT_OWNED: 403,
  OFFLINE_POLICY_NOT_ALLOWED: 403,
  OFFLINE_OPERATION_PROHIBITED: 403,
  SESSION_NOT_OWNED_OR_CLOSED: 409,
  DUPLICATE: 409,
  DEVICE_NOT_ACTIVE: 409,
  NOT_SYNCABLE: 409,
  NOT_FAILED: 409,
  RETRY_LIMIT_REACHED: 409,
  CONFLICT_NOT_OPEN: 409,
  CONFLICT_NOT_PROPOSED: 409,
  QUEUE_ITEM_NOT_FOUND: 422,
  CONFLICT_NOT_FOUND: 422,
};

/** Statuses that are successful results (never a refusal). Echoed outcome and decision values are validated by zod first. */
export const SUCCESS_STATUS = new Set([
  "QUEUED", "PROPOSED", "DRAFT_SAVED_PENDING_HUMAN_REVIEW", "CITED", "NO_VISIBLE_SOURCE", "GENERATED_ON_THE_FLY",
  "SYNCED", "FAILED_TRANSIENT", "CONFLICT", "APPROVED", "REJECTED",
]);

/** SQLSTATE to HTTP. 22023 and 23514 are input problems (422). 42501 is a role or SoD refusal (403). 55000 is a state conflict (409). */
export const SQLSTATE_HTTP: Record<string, number> = {
  "42501": 403,
  "55000": 409,
  "22023": 422,
  "23514": 422,
  "23503": 422,
  "P0002": 422,
  "23505": 409,
  "40001": 409,
};

/** Fallback code per SQLSTATE when the message carries no whitelisted code. */
export const SQLSTATE_CODE: Record<string, string> = {
  "42501": "FORBIDDEN_ROLE",
  "55000": "STATE_CONFLICT",
  "22023": "INVALID_INPUT",
  "23514": "CHECK_VIOLATION",
  "23503": "REFERENCE_INVALID",
  "P0002": "NOT_FOUND",
  "23505": "DUPLICATE",
  "40001": "VERSION_CONFLICT",
};

/** Named codes raised by 0049 to 0057 (and the shared role helper). Only these may reach a client. */
export const KNOWN_CODES = new Set<string>([
  "FORBIDDEN_ROLE", "NO_APP_USER", "USER_NOT_PROVISIONED", "ROLE_UNKNOWN", "SELF_APPROVAL_FORBIDDEN",
  "ALERT_NOT_FOUND", "ALERT_NOT_OPEN", "ALREADY_APPROVED", "CHANGE_NOT_FOUND", "CHECKSUM_NOT_SHA256",
  "DEPLOYMENT_TYPE_NOT_ALLOWED", "DESCRIPTION_REQUIRED", "DEVIATION_NOT_FOUND", "DEVICE_FINGERPRINT_INVALID",
  "DEVICE_NOT_FOUND", "DISPOSITION_REQUIRED", "DOCUMENT_APPROVED_IMMUTABLE", "DOCUMENT_NOT_FOUND",
  "DOCUMENT_REF_REQUIRED", "DRAFT_NOT_PENDING", "EDITION_SOURCE_AND_LABEL_REQUIRED",
  "FEEDBACK_ONLY_OWN_ASSISTANT_MESSAGE", "FORBIDDEN_SYNC_DEVICE_READ", "HAZARD_AND_MITIGATION_REQUIRED",
  "INVALID_ACCESS_SCOPE", "INVALID_CHECKSUM_SHA256", "INVALID_DECISION", "INVALID_DOC_TYPE",
  "INVALID_INDEXING_STATUS", "INVALID_MAX_AGE", "INVALID_OFFLINE_MODE", "INVALID_PHASE", "INVALID_RATING",
  "INVALID_RESOLUTION", "INVALID_REVIEW_DECISION", "INVALID_RISK_CLASS", "INVALID_RISK_LEVEL", "INVALID_SEVERITY",
  "INVALID_STATE", "INVALID_STATUS", "INVALID_SYNC_OUTCOME", "INVALID_TEST_LEVEL", "INVALID_TEST_STATUS",
  "MODEL_NAME_REQUIRED", "MODEL_NOT_FOUND", "OFFLINE_POLICY_MISSING", "OOS_NOT_FOUND", "OPERATION_REQUIRED",
  "PAYLOAD_MUST_BE_OBJECT", "PROHIBITED_OPERATION_CANNOT_BE_OFFLINE", "PROJECT_NOT_FOUND", "PROJECT_REQUIRED",
  "QUESTION_LENGTH_INVALID", "QUEUE_ITEM_FIELDS_REQUIRED", "REFERENCE_EDITION_AND_DOCUMENT_REQUIRED",
  "REQUIREMENT_NOT_FOUND", "REQUIREMENT_REQUIRED", "REQUIREMENT_TEXT_REQUIRED", "REVIEW_EDITION_REQUIRED",
  "RISK_APPROVED_IMMUTABLE", "RISK_NOT_FOUND", "RISK_SCORE_OUT_OF_RANGE", "SESSION_NOT_OWNED_OR_CLOSED",
  "SESSION_PURPOSE_REQUIRED", "SOURCE_CODE_AND_NAME_REQUIRED", "SOURCE_NOT_FOUND", "SYSTEM_NAME_REQUIRED",
  "TEST_APPROVED_IMMUTABLE", "TEST_CASE_REQUIRED", "TEST_NOT_EXECUTED", "TEST_NOT_FOUND", "TITLE_REQUIRED",
  "OFFLINE_OPERATION_PROHIBITED", "NOT_OWNER", "DUPLICATE", "RETRY_LIMIT_REACHED",
]);

/** Fixed client messages by HTTP status. Raw database text is never used. */
export const SAFE_MESSAGE: Record<number, string> = {
  403: "Not allowed for this role or this action.",
  409: "The request conflicts with the current state.",
  422: "The request cannot be applied. Check the input.",
  500: "Unexpected server error.",
};

/** Exact refusal code for a jsonb status that is not a success. */
export function refusalFor(status: string): { http: number; code: string } {
  if (status.startsWith("BLOCKED:")) return { http: 403, code: "AI_OUTPUT_BLOCKED" };
  const http = REFUSAL_STATUS_HTTP[status] ?? 422;
  const code = REFUSAL_STATUS_HTTP[status] ? status : "UNKNOWN_STATUS";
  return { http, code };
}

export const OFFLINE_BLOCKED_OPERATIONS = ["ESIGN", "APPROVE_RESULT", "ISSUE_COA", "CLOSE_OOS", "RBAC_CHANGE", "AUDIT_EXPORT"] as const;

// ----- Input schemas (zod, strict). Value lists are used only where the database function defines them exactly. -----
const UUID = z.string().uuid("must be a UUID");
const TXT = (max: number) => z.string().trim().min(1, "required").max(max);
const OPT = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null));
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD");
const INT = z.number().int();
const LIMIT = z.object({ limit: z.coerce.number().int().min(1).max(500).optional() }).strict();

export const schemas = {
  uuid: UUID,
  limitQuery: LIMIT,
  // M17
  regSourceCreate: z.object({ code: TXT(40), name: TXT(200), publisher: OPT(200), source_type: TXT(40), source_category: OPT(40) }).strict(),
  regEditionsQuery: z.object({ source_id: UUID.optional() }).strict(),
  regEditionCreate: z.object({
    source_id: UUID, edition_label: TXT(80), publication_date: DATE, effective_from: DATE,
    effective_to: DATE.nullable().optional().transform((v) => v ?? null), access_status: TXT(40), license_reference: OPT(200),
  }).strict(),
  regRefCreate: z.object({
    edition_id: UUID, document_ref: OPT(200), monograph_ref: OPT(200), section_ref: OPT(200), page_ref: OPT(40),
    content_uri: OPT(500), checksum: OPT(128), access_class: OPT(40),
  }).strict(),
  regReviewsQuery: z.object({ edition_id: UUID.optional() }).strict(),
  regReviewCreate: z.object({ edition_id: UUID, change_summary: TXT(2000), impact_assessment: TXT(2000), decision: TXT(40) }).strict(),
  // M18
  aiSourceCreate: z.object({ document_id: UUID, source_version_id: TXT(80), classification: TXT(40), access_scope: TXT(40) }).strict(),
  aiIndexing: z.object({ status: z.enum(["PENDING", "INDEXED", "WITHDRAWN"]) }).strict(),
  aiModelCreate: z.object({ provider: TXT(80), model_name: TXT(120), deployment_type: TXT(40), version_label: TXT(40), data_policy_ref: TXT(120) }).strict(),
  aiModelEnabled: z.object({ enabled: z.boolean() }).strict(),
  aiSessionStart: z.object({ purpose: TXT(200) }).strict(),
  aiAsk: z.object({ question: z.string().trim().min(3).max(500) }).strict(),
  aiFeedback: z.object({
    rating: z.enum(["USEFUL", "NOT_USEFUL", "WRONG_SOURCE"]), issue_code: OPT(40), comments: OPT(1000),
  }).strict(),
  aiPdfDraft: z.object({ document_ref: TXT(200), payload: z.record(z.string(), z.unknown()), reason: TXT(500) }).strict(),
  // M20
  offPolicySet: z.object({
    role_code: TXT(40), operation: TXT(40), data_class: TXT(40), offline_mode: TXT(20), max_age: INT.min(0).max(100000),
    wipe_on_logout: z.boolean(),
  }).strict(),
  offDeviceRegister: z.object({ device_fingerprint: TXT(200) }).strict(),
  offEnqueue: z.object({
    device_id: UUID, entity_type: TXT(60), entity_id: TXT(120), operation: TXT(40), payload_ref: OPT(200),
    idempotency_key: z.string().trim().min(8).max(120), client_version: OPT(40),
    offline: z.boolean().optional().transform((v) => v ?? false),
  }).strict(),
  aiSearchQuery: z.object({ q: TXT(200) }).strict(),
  offQueueQuery: z.object({ device_id: UUID.optional(), status: TXT(30).optional(), limit: z.coerce.number().int().min(1).max(500).optional() }).strict(),
  offResult: z.object({ outcome: z.enum(["SYNCED", "FAILED_TRANSIENT", "CONFLICT"]), detail: OPT(500), server_version: OPT(80) }).strict(),
  offConflictsQuery: z.object({ status: TXT(30).optional(), limit: z.coerce.number().int().min(1).max(500).optional() }).strict(),
  offPropose: z.object({ resolution: z.enum(["KEEP_SERVER", "KEEP_CLIENT", "MERGE_MANUAL"]) }).strict(),
  offDecide: z.object({ decision: z.enum(["APPROVED", "REJECTED"]) }).strict(),
  offHistoryQuery: z.object({ device_id: UUID.optional(), limit: z.coerce.number().int().min(1).max(500).optional() }).strict(),
  // M21
  valProjectSave: z.object({
    id: UUID.optional(), system_name: TXT(200), scope: TXT(500), environment: TXT(120),
    owner_id: UUID.nullable().optional().transform((v) => v ?? null), status: OPT(40),
  }).strict(),
  valDocQuery: z.object({ doc_type: z.enum(["URS", "FS", "DS", "VSR"]).optional() }).strict(),
  valDocSave: z.object({
    id: UUID.optional(), project_id: UUID, doc_type: z.enum(["URS", "FS", "DS", "VSR"]), version_label: TXT(40),
    status: OPT(40), document_id: UUID.nullable().optional().transform((v) => v ?? null),
  }).strict(),
  valReqQuery: z.object({ doc_id: UUID.optional() }).strict(),
  valReqSave: z.object({ id: UUID.optional(), doc_id: UUID, requirement_text: TXT(4000), risk_level: TXT(20), source_ref: OPT(200) }).strict(),
  valRiskSave: z.object({
    id: UUID.optional(), requirement_id: UUID, hazard: TXT(1000), severity: INT.min(1).max(5), probability: INT.min(1).max(5),
    detectability: INT.min(1).max(5), initial_class: TXT(20), mitigation: TXT(2000), required_test_level: TXT(20), residual_class: TXT(20),
  }).strict(),
  valTraceLink: z.object({
    requirement_id: UUID, design_ref: OPT(200), test_id: UUID.nullable().optional().transform((v) => v ?? null),
    evidence_id: UUID.nullable().optional().transform((v) => v ?? null),
  }).strict(),
  valTestsQuery: z.object({ phase: z.enum(["IQ", "OQ", "PQ"]).optional() }).strict(),
  valTestSave: z.object({
    id: UUID.optional(), phase: z.enum(["IQ", "OQ", "PQ"]), protocol_ref: TXT(120), test_case_id: TXT(80), expected: TXT(2000),
    actual: OPT(2000), status: TXT(20),
  }).strict(),
  valEvidenceQuery: z.object({ test_id: UUID.optional() }).strict(),
  valEvidence: z.object({
    test_id: UUID, file_id: UUID, checksum: z.string().trim().regex(/^[a-fA-F0-9]{64}$/, "must be a 64-hex SHA-256"),
    captured_at: z.string().datetime({ offset: true }).optional(),
  }).strict(),
  valDeviationRecord: z.object({
    project_id: UUID, test_id: UUID.nullable().optional().transform((v) => v ?? null), description: TXT(2000), severity: TXT(20),
    capa_id: UUID.nullable().optional().transform((v) => v ?? null),
  }).strict(),
  valDisposition: z.object({ disposition: TXT(2000) }).strict(),
  valChangeSubmit: z.object({ title: TXT(200), reason: TXT(2000), impact: TXT(2000), risk: TXT(2000) }).strict(),
  valChangeDecide: z.object({ decision: TXT(20) }).strict(),
  valSummaryQuery: z.object({ project_id: UUID }).strict(),
};
