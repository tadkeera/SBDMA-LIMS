// Wave 3 route plumbing (DEC-74, Station 3B). Every write calls a wf_* function with the caller's own session (DEC-67).
// The DB decides authorisation and business rules. This layer maps raised errors and {ok:false} refusals to HTTP.
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, fromDbError, ok } from "@/lib/server/api";
import { wave3Status, WAVE3_STATUS } from "@/lib/domain/wave3";
import { isRefusal } from "@/lib/domain/wave2";

/** Calls a Wave 3 RPC. Raised business codes and {ok:false} refusals map to 403/404/409/422, never 200. */
export async function wf3Call(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 200): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) {
    const msg = (error.message ?? "").trim();
    const named = msg.split(/[:\s]/)[0];
    if (named in WAVE3_STATUS) return fail(wave3Status(named), named, msg, corr);
    return fromDbError(error, corr);
  }
  if (isRefusal(data)) return fail(wave3Status(data.code), data.code, data.code, corr);
  return ok(data, corr, status);
}

export { WAVE3_STATUS };
