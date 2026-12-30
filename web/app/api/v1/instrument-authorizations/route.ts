// GET /api/v1/instrument-authorizations: M13 instrument authorizations (PG-TRN-INST-AUTH). Read through RPC wf_list_instrument_auths (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { callGate, fromDbError, ok, optText, prepare, prepareRead, text, uuid, isoDate, isoDateTime } from "@/lib/server/api";
import { z } from "zod";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_instrument_auths");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

const instAuthBody = z.object({
  user_id: uuid,
  instrument_id: uuid,
  valid_from: isoDate,
  valid_to: isoDate.nullable().optional(),
});

// POST: grant an instrument authorization (INSTRUMENT_OFFICER; self-authorization refused). Single step for now (GAP-W2-INST-AUTH-4EYES).
export async function POST(req: Request) {
  const p = await prepare(req, instAuthBody);
  if (p.early) return p.early;
  return callGate(p.client, "wf_grant_instrument_auth", {
    p_user_id: p.body.user_id, p_instrument_id: p.body.instrument_id,
    p_valid_from: p.body.valid_from, p_valid_to: p.body.valid_to ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
