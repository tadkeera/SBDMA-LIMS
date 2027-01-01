// GET /api/v1/wf4/samples/{id}/review: one sample for the M11 screens (read only, DEC-87, migration 0043).
// Returns the header, latest results with review state, every result version (AT-10 history) and the reviews.
import { prepareRead } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf4Call(p.client, "wf_get_sample_review", { p_sample_id: id }, p.corr);
}
