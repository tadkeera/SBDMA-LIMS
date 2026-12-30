// POST /api/v1/requests: create a request in Draft (PG-SMP-REQ-NEW; RECEPTION_OFFICER).
import { z } from "zod";
import { callRpc, prepare, optText, uuid } from "@/lib/server/api";

// Reason is required and at least 5 characters (PG-SMP-REQ-NEW, FR-001).
const body = z.object({ requester_id: uuid, reason: z.string().trim().min(5, "reason: at least 5 characters").max(500) });

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_request", {
    p_requester_id: p.body.requester_id, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr, 201);
}
