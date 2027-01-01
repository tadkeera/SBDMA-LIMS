import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/ai/sources/[id]/indexing (station 6B, DEC-105). Calls wf6_ai_set_indexing_status with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_ai_set_indexing_status", { id, body: schemas.aiIndexing, args: (b, id) => ({ p_source_id: id, p_status: b.status }) });
}
