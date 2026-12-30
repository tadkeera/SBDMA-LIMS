// GET /api/v1/method-authorizations: M13 method authorizations (PG-TRN-METHOD-AUTH). Read through RPC wf_list_method_auths (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { callGate, fromDbError, ok, optText, prepare, prepareRead, text, uuid, isoDate, isoDateTime } from "@/lib/server/api";
import { z } from "zod";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_method_auths");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

const methodAuthBody = z.object({
  user_id: uuid,
  method_version_id: uuid,
  valid_from: isoDate,
  valid_to: isoDate.nullable().optional(),
});

// POST: request a method authorization (TRAINING_COORDINATOR). Self-authorization is refused. The request is Pending until a second person decides.
export async function POST(req: Request) {
  const p = await prepare(req, methodAuthBody);
  if (p.early) return p.early;
  return callGate(p.client, "wf_request_method_auth", {
    p_user_id: p.body.user_id, p_method_version_id: p.body.method_version_id,
    p_valid_from: p.body.valid_from, p_valid_to: p.body.valid_to ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
