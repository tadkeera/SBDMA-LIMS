import { wf6Read } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/summary (station 6B, DEC-105). Calls wf6_val_summary with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_summary", { query: schemas.valSummaryQuery, args: (q) => ({ p_project_id: q.project_id }) });
}
