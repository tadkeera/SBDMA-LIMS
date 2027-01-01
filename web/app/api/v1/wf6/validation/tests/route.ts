import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/tests (station 6B, DEC-105). Calls wf6_val_test_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_test_list", { query: schemas.valTestsQuery, args: (q) => ({ p_phase: q.phase ?? null }) });
}

// POST /api/v1/wf6/validation/tests (station 6B, DEC-105). Calls wf6_val_test_save with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_test_save", { body: schemas.valTestSave, args: (b) => ({ p_id: b.id ?? null, p_phase: b.phase, p_protocol_ref: b.protocol_ref, p_test_case_id: b.test_case_id, p_expected: b.expected, p_actual: b.actual, p_status: b.status }) });
}
