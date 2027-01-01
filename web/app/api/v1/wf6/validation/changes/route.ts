import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/changes (station 6B, DEC-105). Calls wf6_val_change_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_change_list", { args: {} });
}

// POST /api/v1/wf6/validation/changes (station 6B, DEC-105). Calls wf6_val_change_submit with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_change_submit", { body: schemas.valChangeSubmit, args: (b) => ({ p_title: b.title, p_reason: b.reason, p_impact: b.impact, p_risk: b.risk }), status: 201 });
}
