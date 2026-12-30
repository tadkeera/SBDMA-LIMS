// POST /api/v1/custody/{id}/correct: linked correction event (AT-31). QA only. The original is never changed.
import { z } from "zod";
import { callRpc, prepare, text } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ reason: text(500) });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_correct_custody_event", {
    p_original_event_id: id, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr, 201);
}
