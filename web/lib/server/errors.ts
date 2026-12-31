// Maps errors raised by the Wave 1 RPCs (0015, 0016) to HTTP responses.
// The RPCs raise "CODE" or "CODE:detail" with a SQLSTATE. The named code is checked first, then the SQLSTATE.

export type ApiError = { status: number; code: string; message: string };

const CODE_STATUS: Record<string, number> = {
  VERSION_CONFLICT: 409,
  DUPLICATE_INTAKE: 409,
  ALREADY_ACKNOWLEDGED: 409,
  FORBIDDEN: 403,
  FORBIDDEN_ROLE: 403,
  NOT_RECIPIENT: 403,
  NOT_CUSTODIAN: 403,
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  OBJECT_NOT_FOUND: 404,
  VERSION_REQUIRED: 422,
  REASON_REQUIRED: 422,
  TITLE_REQUIRED: 422,
  INVALID_HASH: 422,
  KEY_OUTSIDE_SAMPLE: 422,
  INVALID_QUANTITY: 422,
  UNKNOWN_UNIT: 422,
  UNKNOWN_CONDITION_CODE: 422,
  UNIT_MISMATCH: 422,
  INSUFFICIENT_QUANTITY: 422,
  TYPE_REQUIRED: 422,
  SEAL_STATUS_REQUIRED: 422,
  SELF_HANDOVER: 422,
  HANDOVER_PENDING: 422,
  REQUEST_NOT_OPEN: 422,
  NOT_A_HANDOVER: 422,
  ILLEGAL_TRANSITION: 422,
  ACCEPT_BLOCKED: 422,
  ALIQUOT_NOT_ALLOWED: 422,
  SAMPLE_CLOSED: 422,
  NO_CONTAINER: 422,
};

/** Converts a PostgREST/RPC error to an API error. Unknown errors are 500 and never echo the database message. */
export function toApiError(err: { code?: string; message?: string } | null | undefined): ApiError {
  const raw = (err?.message ?? "").trim();
  const named = raw.split(/[:\s]/)[0];
  if (CODE_STATUS[named]) return { status: CODE_STATUS[named], code: named, message: raw };
  switch (err?.code) {
    case "40001": return { status: 409, code: "VERSION_CONFLICT", message: "The record changed. Reload and retry." };
    case "23505": return { status: 409, code: "DUPLICATE", message: "Duplicate record." };
    case "42501": return { status: 403, code: "FORBIDDEN", message: "Not allowed for this role." };
    case "P0002": return { status: 404, code: "NOT_FOUND", message: "Record not found." };
    case "22023": return { status: 422, code: "INVALID_STATE", message: "The request cannot be applied in the current state." };
    // 23514 = check_violation (a CHECK constraint refused the value). A client input problem, not a server fault (GAP-SHARED-FROMDBERROR-23514).
    case "23514": return { status: 422, code: "CHECK_VIOLATION", message: "A value does not satisfy a database rule." };
    default: return { status: 500, code: "INTERNAL", message: "Unexpected server error." };
  }
}
