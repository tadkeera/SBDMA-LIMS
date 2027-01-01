import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/documents (station 6B, DEC-105). Calls wf6_val_document_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_document_list", { query: schemas.valDocQuery, args: (q) => ({ p_doc_type: q.doc_type ?? null }) });
}

// POST /api/v1/wf6/validation/documents (station 6B, DEC-105). Calls wf6_val_document_save with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_document_save", { body: schemas.valDocSave, args: (b) => ({ p_id: b.id ?? null, p_project_id: b.project_id, p_doc_type: b.doc_type, p_version_label: b.version_label, p_status: b.status, p_document_id: b.document_id }) });
}
