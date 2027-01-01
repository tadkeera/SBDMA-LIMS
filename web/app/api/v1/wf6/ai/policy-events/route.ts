import { limitOf, wf6Read } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/ai/policy-events (station 6B, DEC-105). Calls wf6_ai_list_policy_events with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_list_policy_events", { query: schemas.limitQuery, args: (q) => ({ p_limit: limitOf(q) }) });
}
