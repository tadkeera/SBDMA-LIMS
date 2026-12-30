// POST /api/v1/requests: create a request in Draft (PG-SMP-REQ-NEW; RECEPTION_OFFICER).
import { z } from "zod";
import { callRpc, prepare, optText, uuid } from "@/lib/server/api";

const body = z.object({ requester_id: uuid, reason: optText(500) });

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_request", {
    p_requester_id: p.body.requester_id, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr, 201);
}
