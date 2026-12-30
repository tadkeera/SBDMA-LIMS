// POST /api/v1/method-authorizations/{id}/decision: approve or reject a pending method authorization (four-eyes).
import { z } from "zod";
import { callGate, optText, prepare, uuid } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ decision: z.enum(["APPROVE", "REJECT"]), reason: optText(500) });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_decide_method_auth", {
    p_authorization_id: id, p_decision: p.body.decision, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr);
}
