import "server-only"; // DEC-87 (T-APP-17): the service-role client below must never reach a client bundle.
// Wave 4 route plumbing (DEC-86, Station 4B). Every write calls a wf_* function with the caller's own session (DEC-67),
// except the public CoA verification, which uses the service role on the server only (DEC-85, migration 0041).
// The DB decides authorisation and business rules. This layer maps raised codes to HTTP and never echoes raw DB text.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { fail, fromDbError, ok } from "@/lib/server/api";
import { isRefusal } from "@/lib/domain/wave2";

/** Raised code -> HTTP status and a fixed, non-technical message. Unknown codes fall back to fromDbError (no raw text). */
export const WF4_STATUS: Record<string, { status: number; message: string }> = {
  FORBIDDEN_ROLE: { status: 403, message: "Your role may not perform this action." },
  FORBIDDEN_SCOPE: { status: 403, message: "This record is outside your assignment scope." },
  SELF_REVIEW_FORBIDDEN: { status: 403, message: "You cannot review a result you entered (AT-09)." },
  SOD_PRIOR_REVIEWER: { status: 403, message: "You already reviewed this result at another level (AT-09)." },
  MFA_REQUIRED: { status: 403, message: "A verified second factor (aal2) is required for this action." },
  REAUTH_REQUIRED: { status: 401, message: "Re-authentication with your account password is required." },
  NOT_FOUND: { status: 404, message: "Record not found." },
  INVALID_STATE: { status: 409, message: "The record is not in a state that allows this action." },
  NOT_LATEST: { status: 409, message: "A newer result version exists. Amend the latest version." },
  COA_ACTIVE_LOCK: { status: 409, message: "An active CoA locks this result. Revoke the CoA first (AT-10)." },
  COA_ALREADY_ISSUED: { status: 409, message: "An active CoA already exists for this sample." },
  ALREADY_REVOKED: { status: 409, message: "This CoA version is already revoked." },
  INVALID_REVIEW_TYPE: { status: 422, message: "review_type must be TECHNICAL, QA or FINAL." },
  MEANING_INVALID: { status: 422, message: "The e-signature meaning is not allowed (DEC-13)." },
  MEANING_MISMATCH: { status: 422, message: "The e-signature meaning does not match this review step." },
  INVALID_DECISION: { status: 422, message: "The decision is not allowed at this review step." },
  OOS_OPEN: { status: 422, message: "An open OOS case blocks this action (AT-07, BR-06)." },
  TESTS_INCOMPLETE: { status: 422, message: "Tests are incomplete or have no results (BR-08)." },
  PRIOR_REVIEW_MISSING: { status: 422, message: "The previous review level is missing." },
  REASON_REQUIRED: { status: 422, message: "A reason of at least 15 characters is required (DEC-14)." },
  RESULT_NOT_APPROVED: { status: 422, message: "Only an approved result can be amended." },
  RESULTS_NOT_APPROVED: { status: 422, message: "Every latest result needs a final approval before a CoA." },
  COA_NOT_ALLOWED_STATUS: { status: 422, message: "A CoA can only be issued for an Approved sample." },
  RULE_NOT_CONFIGURED: { status: 422, message: "The test has no approved rounding rule (DEC-36)." },
};

/** Calls a Wave 4 RPC. Raised codes and {ok:false} refusals map to 401/403/404/409/422, never 200. */
export async function wf4Call(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 200): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return wf4Error(error, corr);
  if (isRefusal(data)) return fail(422, String(data.code), "The request was refused by a business rule.", corr);
  return ok(data, corr, status);
}

export function wf4Error(error: { code?: string; message?: string }, corr: string): Response {
  const named = ((error.message ?? "").trim().match(/^[A-Z][A-Z0-9_]+/) ?? [""])[0];
  const hit = WF4_STATUS[named];
  if (hit) return fail(hit.status, named, hit.message, corr);
  return fromDbError(error, corr);
}

/**
 * Server-side re-authentication for an e-signature (AT-09). The password is checked by Supabase Auth against the
 * caller's own account, using a throwaway client with no persisted session. That session is revoked locally at once.
 * The password is never logged, stored or returned. Returns the re-auth time, or null when the check fails.
 */
export async function reauthenticate(email: string, password: string): Promise<{ ok: true; at: string } | { ok: false; rateLimited: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase public configuration is missing");
  const c = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data.session) return { ok: false, rateLimited: error?.status === 429 };
  await c.auth.signOut({ scope: "local" }).catch(() => undefined);
  return { ok: true, at: new Date().toISOString() };
}

/** The verified e-mail of the caller (auth.getUser validates the token with Supabase). */
export async function callerEmail(req: Request, client: SupabaseClient): Promise<string | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") && h.length > 7 ? h.slice(7).trim() : null;
  const { data: { user } } = token ? await client.auth.getUser(token) : await client.auth.getUser();
  return user?.email ?? null;
}

/** Service-role client for the public verification route only. Server-side; never imported by client code. */
export function serviceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Verification service configuration is missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

// ---------------------------------------------------------------------------
// Rate limit for the public verification route (GAP-W4-VERIFY-RATE-LIMIT).
// In-memory, per client IP, fixed one-minute window. Each serverless instance keeps its own counts, so the limit
// is a light brake, not a guarantee. A shared store (for example Upstash or a Postgres counter) is needed before production.
// ---------------------------------------------------------------------------
const WINDOW_MS = 60_000;
const LIMIT = 30;
const buckets = new Map<string, { start: number; count: number }>();

export function rateLimitHit(key: string, now = Date.now()): { allowed: boolean; remaining: number } {
  const b = buckets.get(key);
  if (!b || now - b.start >= WINDOW_MS) {
    buckets.set(key, { start: now, count: 1 });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (now - v.start >= WINDOW_MS) buckets.delete(k);
    return { allowed: true, remaining: LIMIT - 1 };
  }
  b.count += 1;
  return { allowed: b.count <= LIMIT, remaining: Math.max(0, LIMIT - b.count) };
}

export function clientKey(req: Request): string {
  const xf = req.headers.get("x-forwarded-for") ?? "";
  return xf.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

// ---------------------------------------------------------------------------
// CSV (RFC 4180) with the STD-21 header and PROVISIONAL tag (DEC-36). Column set = union of keys, in first-seen order.
// ---------------------------------------------------------------------------
function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportCsv(report: string, rows: Record<string, unknown>[], note: string | undefined, generatedAt: string): string {
  const cols: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
  const head = [
    `# STD-21 Reports and statistics | report: ${report} | PROVISIONAL (DEC-36): wording and formulas pending owner approval`,
    `# generated_at: ${generatedAt} | source: wf_report_* (role-scoped, BR-15) | provisional: true`,
  ];
  if (note) head.push(`# note: ${note.replace(/\r?\n/g, " ")}`);
  const body = [cols.map(cell).join(",")];
  for (const r of rows) body.push(cols.map((c) => cell(r[c])).join(","));
  return head.concat(body).join("\r\n") + "\r\n";
}
