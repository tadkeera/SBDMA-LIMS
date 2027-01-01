import { wf6Action } from "@/lib/server/wf6";

// POST /api/v1/wf6/ai/pdf-drafts/[id]/reject (station 6B, DEC-105). Calls wf6_ai_reject_pdf_draft with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Action(req, "wf6_ai_reject_pdf_draft", id, (i) => ({ p_draft_id: i }));
}
