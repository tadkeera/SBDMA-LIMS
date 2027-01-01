import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/ai/models/[id]/enabled (station 6B, DEC-105). Calls wf6_ai_set_model_enabled with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_ai_set_model_enabled", { id, body: schemas.aiModelEnabled, args: (b, id) => ({ p_model_id: id, p_enabled: b.enabled }) });
}
