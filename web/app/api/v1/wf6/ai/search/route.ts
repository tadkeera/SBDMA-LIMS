import { wf6Read } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/ai/search?q= (station 6D-FIX, DEC-109, GAP-6C1-07). Calls wf6_ai_search: local deterministic search over
// visible indexed sections (ACL, AT-19). Nothing is saved and nothing leaves the database. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_search", { query: schemas.aiSearchQuery, args: (q) => ({ p_query: q.q }) });
}
