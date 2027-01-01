import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/requirements (station 6B, DEC-105). Calls wf6_val_requirement_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_requirement_list", { query: schemas.valReqQuery, args: (q) => ({ p_doc_id: q.doc_id ?? null }) });
}

// POST /api/v1/wf6/validation/requirements (station 6B, DEC-105). Calls wf6_val_requirement_save with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_requirement_save", { body: schemas.valReqSave, args: (b) => ({ p_id: b.id ?? null, p_doc_id: b.doc_id, p_requirement_text: b.requirement_text, p_risk_level: b.risk_level, p_source_ref: b.source_ref }) });
}
