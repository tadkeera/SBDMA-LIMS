// GET /api/v1/wf4/coa/verify?token=...: PUBLIC verification (AT-12). No sign-in.
// Uses the service role on the server only (migration 0041: anon has no EXECUTE). Returns only non-confidential fields.
// Light rate limit per client IP (GAP-W4-VERIFY-RATE-LIMIT: in-memory, per instance).
import { fail, fromDbError, ok } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";
import { clientKey, rateLimitHit, serviceClient } from "@/lib/server/wf4";

const FIELDS = ["status", "certificate_no", "version_no", "issued_at", "revoked_at", "content_hash_prefix", "verified_at"] as const;

export async function GET(req: Request) {
  const corr = correlationIdFor(req);
  const rl = rateLimitHit(clientKey(req));
  if (!rl.allowed) {
    const res = fail(429, "RATE_LIMITED", "Too many verification requests. Wait one minute and retry.", corr);
    res.headers.set("retry-after", "60");
    return res;
  }
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return fail(422, "VALIDATION", "token: required", corr);
  let data: unknown; let error: { code?: string; message?: string } | null;
  try {
    ({ data, error } = await serviceClient().rpc("wf_verify_coa_certificate", { p_token: token }));
  } catch {
    return fail(503, "UNAVAILABLE", "Verification is temporarily unavailable.", corr);
  }
  if (error) return fromDbError(error, corr);
  const d = (data ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const f of FIELDS) out[f] = d[f] ?? null;
  out.status = d.status ?? "Not Found";
  out.verified_at = d.verified_at ?? new Date().toISOString();
  const res = ok(out, corr);
  res.headers.set("x-ratelimit-remaining", String(rl.remaining));
  return res;
}
