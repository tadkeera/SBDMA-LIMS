// Shared API plumbing for /api/v1 (DEC-64, Station 1B).
// Every write goes through an RPC called with the caller's own session, so the database enforces RBAC (AT-13, AT-33).
// The web layer adds: caller resolution, zod validation, correlation ids, and error mapping. It never uses the service role.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z, type ZodTypeAny } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toApiError } from "@/lib/server/errors";
import { correlationIdFor } from "@/lib/server/audit";
import { isRefusal, refusalMessage, refusalStatus } from "@/lib/domain/wave2";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Caller = { authUserId: string; permissions: Set<string>; roles: Set<string> };

function bearerToken(req: Request): string | null {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") && h.length > 7 ? h.slice(7).trim() : null;
}

/** Bearer token (API clients and tests) or the signed-in cookie session (browser). Both use the anon key. */
export async function clientFor(req: Request): Promise<SupabaseClient> {
  const token = bearerToken(req);
  if (!token) return createSupabaseServerClient();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase public configuration is missing");
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Resolves the verified caller (auth.getUser validates the token with Supabase) and their permissions and roles. */
export async function callerFor(req: Request, client: SupabaseClient): Promise<Caller | null> {
  const token = bearerToken(req);
  const { data: { user }, error } = token ? await client.auth.getUser(token) : await client.auth.getUser();
  if (error || !user) return null;
  const [perms, roles] = await Promise.all([client.rpc("my_permissions"), client.rpc("my_roles")]);
  if (perms.error || roles.error) return null;
  return {
    authUserId: user.id,
    permissions: new Set((perms.data ?? []) as string[]),
    roles: new Set((roles.data ?? []) as string[]),
  };
}

export function ok(data: unknown, corr: string, status = 200): Response {
  return Response.json({ ok: true, data, correlation_id: corr }, {
    status, headers: { "x-correlation-id": corr, "cache-control": "no-store" },
  });
}

export function fail(status: number, code: string, message: string, corr: string): Response {
  return Response.json({ ok: false, error: { code, message }, correlation_id: corr }, {
    status, headers: { "x-correlation-id": corr, "cache-control": "no-store" },
  });
}

export function fromDbError(err: { code?: string; message?: string }, corr: string): Response {
  const e = toApiError(err);
  if (e.status === 500) console.error(`[api] ${corr} unmapped database error (sqlstate ${err.code ?? "none"})`);
  return fail(e.status, e.code, e.message, corr);
}

export async function callRpc(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 200): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return fromDbError(error, corr);
  return ok(data, corr, status);
}

/**
 * Calls a Wave 2 gate RPC. A refusal (ok:false) is returned as an HTTP error with its code (403, 409 or 422, see
 * lib/domain/wave2.ts). The RPC has already written the refusal audit row, so the response must not be 200.
 */
export async function callGate(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 200): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return fromDbError(error, corr);
  if (isRefusal(data)) return fail(refusalStatus(data.code), data.code, refusalMessage(data.code), corr);
  return ok(data, corr, status);
}

export async function readBody<T extends ZodTypeAny>(req: Request, schema: T, corr: string):
  Promise<{ ok: true; data: z.infer<T> } | { ok: false; res: Response }> {
  let raw: unknown;
  try { raw = await req.json(); } catch { return { ok: false, res: fail(400, "BAD_JSON", "Body must be JSON.", corr) }; }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    return { ok: false, res: fail(422, "VALIDATION", msg, corr) };
  }
  return { ok: true, data: parsed.data };
}

/** Common preamble for a protected route: correlation id, UUID path param, session, and body. */
export async function prepare<T extends ZodTypeAny>(req: Request, schema: T, id?: string) {
  const corr = correlationIdFor(req);
  if (id !== undefined && !UUID_RE.test(id)) return { corr, early: fail(422, "VALIDATION", "id: must be a UUID", corr) } as const;
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return { corr, early: fail(401, "UNAUTHENTICATED", "Sign in required.", corr) } as const;
  const body = await readBody(req, schema, corr);
  if (!body.ok) return { corr, early: body.res } as const;
  return { corr, client, caller, body: body.data, early: null } as const;
}

// Shared zod building blocks (no value lists are invented here; lists come from MBS or the approved spec).
export const uuid = z.string().regex(UUID_RE, "must be a UUID");
export const version = z.number().int().min(1, "must be >= 1");
export const text = (max: number) => z.string().trim().min(1).max(max);
export const optText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));
export const sealStatus = z.string().trim().regex(/^[A-Za-z_]{2,40}$/, "letters and underscores only");
export const quantity = z.number().positive().finite();
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD");
export const isoDateTime = z.string().datetime({ offset: true, message: "must be an ISO 8601 date-time with offset" });

/** Preamble for a read route: correlation id, client and verified caller (no body). */
export async function prepareRead(req: Request, id?: string) {
  const corr = correlationIdFor(req);
  if (id !== undefined && !UUID_RE.test(id)) return { corr, early: fail(422, "VALIDATION", "id: must be a UUID", corr) } as const;
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return { corr, early: fail(401, "UNAUTHENTICATED", "Sign in required.", corr) } as const;
  return { corr, client, caller, early: null } as const;
}

export const sampleTarget = z.enum(["Under_Accession", "Accepted", "Rejected", "On_Hold", "Registered"]);
