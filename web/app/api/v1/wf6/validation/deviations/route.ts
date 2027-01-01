import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/deviations (station 6B, DEC-105). Calls wf6_val_deviation_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_deviation_list", { args: {} });
}

// POST /api/v1/wf6/validation/deviations (station 6B, DEC-105). Calls wf6_val_deviation_record with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_deviation_record", { body: schemas.valDeviationRecord, args: (b) => ({ p_project_id: b.project_id, p_test_id: b.test_id, p_description: b.description, p_severity: b.severity, p_capa_id: b.capa_id }), status: 201 });
}
