import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/evidence (station 6B, DEC-105). Calls wf6_val_evidence_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_evidence_list", { query: schemas.valEvidenceQuery, args: (q) => ({ p_test_id: q.test_id ?? null }) });
}

// POST /api/v1/wf6/validation/evidence (station 6B, DEC-105). Calls wf6_val_evidence_register with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_evidence_register", { body: schemas.valEvidence, args: (b) => ({ p_test_id: b.test_id, p_file_id: b.file_id, p_checksum: b.checksum, p_captured_at: b.captured_at }), status: 201 });
}
