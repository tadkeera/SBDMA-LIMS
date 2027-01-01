import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/offline/queue/[id]/result (station 6B, DEC-105). Calls wf6_off_record_sync_result with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_off_record_sync_result", { id, body: schemas.offResult, args: (b, id) => ({ p_queue_item_id: id, p_outcome: b.outcome, p_detail: b.detail, p_server_version: b.server_version }) });
}
