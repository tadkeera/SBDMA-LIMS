import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/ai/sessions/[id]/questions (station 6B, DEC-105). Calls wf6_ai_ask with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return wf6Write(req, "wf6_ai_ask", { id, body: schemas.aiAsk, args: (b, id) => ({ p_session_id: id, p_question: b.question }) });
}
