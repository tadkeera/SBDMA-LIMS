import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/offline/conflicts/[id]/decision (station 6B, DEC-105). Calls wf6_off_decide_conflict with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_off_decide_conflict", { id, body: schemas.offDecide, args: (b, id) => ({ p_conflict_id: id, p_decision: b.decision }) });
}
