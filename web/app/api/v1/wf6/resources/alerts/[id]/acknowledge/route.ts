import { wf6Action } from "@/lib/server/wf6";

// POST /api/v1/wf6/resources/alerts/[id]/acknowledge (station 6B, DEC-105). Calls wf6_acknowledge_resource_alert with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Action(req, "wf6_acknowledge_resource_alert", id, (i) => ({ p_alert_id: i }));
}
