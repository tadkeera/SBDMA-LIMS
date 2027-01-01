import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/ai/sessions (station 6B, DEC-105). Calls wf6_ai_start_session with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_ai_start_session", { body: schemas.aiSessionStart, args: (b) => ({ p_purpose: b.purpose }), status: 201 });
}
