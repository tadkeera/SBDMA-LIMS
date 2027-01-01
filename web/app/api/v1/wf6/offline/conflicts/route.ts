import { limitOf, wf6Read } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/offline/conflicts (station 6B, DEC-105). Calls wf6_off_list_conflicts with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_conflicts", { query: schemas.offConflictsQuery, args: (q) => ({ p_status: q.status ?? null, p_limit: limitOf(q) }) });
}
