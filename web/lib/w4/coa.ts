// Shared types and labels for the M12 CoA screens (Station 4C-2, DEC-88). Reads and writes go through /api/v1/wf4.
// The database decides every refusal; the screens show the code and a plain message (no raw database text).
// No server imports here: this file is also used by client components (no next/headers).
const T = (lang: string, ar: string, en: string) => (lang === "ar" ? ar : en);

export type Lang = "ar" | "en";

/** One approved sample that can receive a certificate (from /api/v1/samples, status Approved). */
export type SampleRow = { id: string; sample_no: string; status: string };

export type CoaVersion = {
  version_id: string; version_no: number; issued_at: string | null; revoked_at: string | null; content_hash_prefix: string | null;
};
export type CoaCertificate = {
  certificate_id: string; certificate_no: string; sample_id: string; status: string; versions: CoaVersion[];
};

/** Result of POST /api/v1/wf4/coa. The verification key appears here once and nowhere else. */
export type IssuedCoa = {
  ok: true; certificate_id: string; version_id: string; certificate_no: string; version_no: number;
  content_hash: string; signature_id: string; verification_token: string; token_note: string;
};

/** The seven non-confidential fields the public page may show (DEC-88 §2). */
export type VerifyResult = {
  status: "Valid" | "Revoked" | "Not Found" | string;
  certificate_no: string | null; version_no: number | null; issued_at: string | null;
  revoked_at: string | null; content_hash_prefix: string | null; verified_at: string | null;
};

/** Plain messages for the refusal codes the M12 routes return. Unknown codes show the generic message. */
const MESSAGES: Record<string, [string, string]> = {
  REAUTH_REQUIRED: ["أعد إدخال كلمة المرور لتوقيع هذا الإجراء.", "Re-enter your password to sign this action."],
  OOS_OPEN: ["توجد حالة OOS مفتوحة على هذه العينة، ولا يمكن إصدار الشهادة.", "An open OOS case is on this sample. The certificate cannot be issued."],
  COA_NOT_ALLOWED_STATUS: ["العينة ليست في حالة معتمدة.", "The sample is not in the Approved status."],
  TESTS_INCOMPLETE: ["الاختبارات غير مكتملة.", "Tests are incomplete."],
  RESULTS_NOT_APPROVED: ["بعض النتائج غير معتمدة نهائياً.", "Some results are not finally approved."],
  COA_ALREADY_ISSUED: ["توجد شهادة نشطة لهذه العينة.", "This sample already has an active certificate."],
  COA_ACTIVE_LOCK: ["لا يمكن تعديل نتيجة لعينة لها شهادة نشطة.", "A result cannot be amended while its sample has an active certificate."],
  REASON_REQUIRED: ["سبب الإبطال يجب أن يكون 15 حرفاً على الأقل.", "The revocation reason must be at least 15 characters."],
  ALREADY_REVOKED: ["هذه النسخة مبطلة مسبقاً.", "This version is already revoked."],
  NOT_FOUND: ["العنصر غير موجود.", "The item was not found."],
  FORBIDDEN_ROLE: ["دورك لا يسمح بهذا الإجراء.", "Your role is not allowed to do this."],
  VALIDATION: ["البيانات المدخلة غير صالحة.", "The input is not valid."],
  TOKEN_MISMATCH: ["مفتاح التحقق لا يخص هذه النسخة.", "The verification key does not belong to this version."],
  RATE_LIMITED: ["عدد طلبات التحقق كبير. انتظر دقيقة ثم أعد المحاولة.", "Too many verification requests. Wait one minute and retry."],
};

export function refusalText(lang: Lang, code: string | undefined): string {
  const m = code ? MESSAGES[code] : undefined;
  return m ? T(lang, m[0], m[1]) : T(lang, "تعذر إتمام الطلب.", "The request could not be completed.");
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const CERT_ROLES = ["AUTH_APPROVER", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR", "RECEPTION_OFFICER"];
