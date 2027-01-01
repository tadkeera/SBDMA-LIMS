import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/ai/messages/[id]/feedback (station 6B, DEC-105). Calls wf6_ai_submit_feedback with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_ai_submit_feedback", { id, body: schemas.aiFeedback, args: (b, id) => ({ p_message_id: id, p_rating: b.rating, p_issue_code: b.issue_code, p_comments: b.comments }), status: 201 });
}
