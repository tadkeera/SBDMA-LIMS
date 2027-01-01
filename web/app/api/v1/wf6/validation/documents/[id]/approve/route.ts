import { wf6Action } from "@/lib/server/wf6";

// POST /api/v1/wf6/validation/documents/[id]/approve (station 6B, DEC-105). Calls wf6_val_document_approve with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Action(req, "wf6_val_document_approve", id, (i) => ({ p_id: i }));
}
