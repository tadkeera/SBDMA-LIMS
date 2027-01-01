import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/validation/deviations/[id]/disposition (station 6B, DEC-105). Calls wf6_val_deviation_disposition with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_val_deviation_disposition", { id, body: schemas.valDisposition, args: (b, id) => ({ p_id: id, p_disposition: b.disposition }) });
}
