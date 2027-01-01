import { limitOf, wf6Read } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/offline/history (station 6B, DEC-105). Calls wf6_off_list_history with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_history", { query: schemas.offHistoryQuery, args: (q) => ({ p_device_id: q.device_id ?? null, p_limit: limitOf(q) }) });
}
