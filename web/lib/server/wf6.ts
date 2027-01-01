// Station 6B server layer (DEC-105): the /api/v1/wf6 routes call the Wave 6 RPCs with the caller's own session.
// No service role is used here (owner rule). Every refusal maps to 403, 409 or 422, never 200, and raw PostgreSQL
// text is never returned: the client gets a whitelisted code and a fixed message. The server log keeps the SQLSTATE only.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z, type ZodTypeAny } from "zod";
import { fail, ok, prepare, prepareRead } from "@/lib/server/api";
import {
  KNOWN_CODES, SAFE_MESSAGE, SQLSTATE_CODE, SQLSTATE_HTTP, SUCCESS_STATUS, refusalFor,
} from "@/lib/domain/wave6";

type PgError = { code?: string; message?: string };

/** Maps a PostgreSQL error to a safe response. The named code is used only if it is whitelisted. */
export function pgFailure(err: PgError, corr: string): Response {
  const named = String(err.message ?? "").trim().split(/[:\s]/)[0];
  const sqlstate = err.code ?? "";
  const http = SQLSTATE_HTTP[sqlstate] ?? 500;
  const code = KNOWN_CODES.has(named) ? named : (SQLSTATE_CODE[sqlstate] ?? "INTERNAL");
  if (http === 500) console.error(`[wf6] ${corr} unmapped sqlstate ${sqlstate || "none"}`);
  return fail(http, code, SAFE_MESSAGE[http] ?? SAFE_MESSAGE[500], corr);
}

/** Calls one Wave 6 RPC. A jsonb status that is not a success becomes a refusal (403, 409 or 422). */
export async function wf6Rpc(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 200): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return pgFailure(error, corr);
  // Gate functions that return text: a BLOCKED:* or OFFLINE_OPERATION_PROHIBITED value is a refusal, never a 200.
  if (typeof data === "string" && (data.startsWith("BLOCKED:") || data === "OFFLINE_OPERATION_PROHIBITED")) {
    const r = refusalFor(data);
    return fail(r.http, r.code, SAFE_MESSAGE[r.http] ?? SAFE_MESSAGE[422], corr);
  }
  if (data && typeof data === "object" && !Array.isArray(data) && typeof (data as { status?: unknown }).status === "string") {
    const st = (data as { status: string }).status;
    if (!SUCCESS_STATUS.has(st)) {
      const r = refusalFor(st);
      return fail(r.http, r.code, SAFE_MESSAGE[r.http] ?? SAFE_MESSAGE[422], corr);
    }
  }
  return ok(data ?? null, corr, status);
}

function zodMessage(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
}

/** GET with an optional query schema and an args builder. */
export async function wf6Read(req: Request, fn: string, opts: {
  id?: string; query?: ZodTypeAny; args?: Record<string, unknown> | ((q: Record<string, unknown>, id?: string) => Record<string, unknown>);
} = {}): Promise<Response> {
  const p = await prepareRead(req, opts.id);
  if (p.early) return p.early;
  let q: Record<string, unknown> = {};
  if (opts.query) {
    const raw = Object.fromEntries(new URL(req.url).searchParams.entries());
    const parsed = opts.query.safeParse(raw);
    if (!parsed.success) return fail(422, "VALIDATION", zodMessage(parsed.error), p.corr);
    q = parsed.data as Record<string, unknown>;
  }
  const a = typeof opts.args === "function" ? opts.args(q, opts.id) : (opts.args ?? {});
  return wf6Rpc(p.client, fn, a, p.corr, 200);
}

/** POST with a strict JSON body. status is 201 for a create and 200 for an action. */
export async function wf6Write(req: Request, fn: string, opts: {
  id?: string; body: ZodTypeAny; args: (b: Record<string, unknown>, id?: string) => Record<string, unknown>; status?: number;
}): Promise<Response> {
  const p = await prepare(req, opts.body, opts.id);
  if (p.early) return p.early;
  return wf6Rpc(p.client, fn, opts.args(p.body as Record<string, unknown>, opts.id), p.corr, opts.status ?? 200);
}

/** POST with no body (an action on an id). */
export async function wf6Action(req: Request, fn: string, id: string | undefined, args: (id?: string) => Record<string, unknown>): Promise<Response> {
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf6Rpc(p.client, fn, args(id), p.corr, 200);
}

/** Query helper for routes that take limit or filters. */
export const limitOf = (q: Record<string, unknown>) => (typeof q.limit === "number" ? q.limit : 100);
