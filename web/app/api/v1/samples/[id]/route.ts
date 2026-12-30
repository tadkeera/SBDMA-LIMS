// GET /api/v1/samples/{id}: sample detail. Requester fields are removed for ANALYST (BR-15, FR-006) on the server.
import { clientFor, callerFor, fail, fromDbError, ok, UUID_RE } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";
import { blindRecord } from "@/lib/server/blinding";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const corr = correlationIdFor(req);
  if (!UUID_RE.test(id)) return fail(422, "VALIDATION", "id: must be a UUID", corr);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);

  const { data, error } = await client
    .from("samples")
    .select("id, sample_no, status, version, type, product_id, batch_id, request_id, test_requests(request_no, requester_id)")
    .eq("id", id)
    .maybeSingle();
  if (error) return fromDbError(error, corr);
  if (!data) return fail(404, "NOT_FOUND", "Sample not found.", corr);

  // PostgREST returns the embedded many-to-one relation as an array or an object; take the first row.
  const rel = data.test_requests as unknown;
  const tr = (Array.isArray(rel) ? rel[0] : rel) as { request_no: string | null; requester_id: string | null } | null | undefined;
  const flat = {
    id: data.id, sample_no: data.sample_no, status: data.status, version: data.version, type: data.type,
    product_id: data.product_id, batch_id: data.batch_id, request_id: data.request_id,
    request_no: tr?.request_no ?? null, requester_id: tr?.requester_id ?? null,
  };
  return ok(blindRecord(flat, [...caller.roles]), corr);
}
