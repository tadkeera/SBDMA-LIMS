import { wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// POST /api/v1/wf6/validation/trace-links (station 6B, DEC-105). Calls wf6_val_trace_link_add with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_trace_link_add", { body: schemas.valTraceLink, args: (b) => ({ p_requirement_id: b.requirement_id, p_design_ref: b.design_ref, p_test_id: b.test_id, p_evidence_id: b.evidence_id }), status: 201 });
}
