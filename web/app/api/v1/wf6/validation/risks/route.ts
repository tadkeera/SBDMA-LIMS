import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/risks (station 6B, DEC-105). Calls wf6_val_risk_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_risk_list", { args: {} });
}

// POST /api/v1/wf6/validation/risks (station 6B, DEC-105). Calls wf6_val_risk_save with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_risk_save", { body: schemas.valRiskSave, args: (b) => ({ p_id: b.id ?? null, p_requirement_id: b.requirement_id, p_hazard: b.hazard, p_severity: b.severity, p_probability: b.probability, p_detectability: b.detectability, p_initial_class: b.initial_class, p_mitigation: b.mitigation, p_required_test_level: b.required_test_level, p_residual_class: b.residual_class }) });
}
