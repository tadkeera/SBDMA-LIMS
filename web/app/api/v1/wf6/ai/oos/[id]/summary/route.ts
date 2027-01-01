import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/ai/oos/[id]/summary (station 6B, DEC-105). Calls wf6_ai_oos_summary with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Read(req, "wf6_ai_oos_summary", { id, args: (q, id) => ({ p_oos_id: id }) });
}
