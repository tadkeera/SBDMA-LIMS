import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/offline/conflicts/[id]/propose (station 6B, DEC-105). Calls wf6_off_propose_conflict_resolution with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_off_propose_conflict_resolution", { id, body: schemas.offPropose, args: (b, id) => ({ p_conflict_id: id, p_resolution: b.resolution }) });
}
