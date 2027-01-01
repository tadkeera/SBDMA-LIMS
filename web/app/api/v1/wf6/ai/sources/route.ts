import { limitOf, wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/ai/sources (station 6B, DEC-105). Calls wf6_ai_list_sources with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_list_sources", { query: schemas.limitQuery, args: (q) => ({ p_limit: limitOf(q) }) });
}

// POST /api/v1/wf6/ai/sources (station 6B, DEC-105). Calls wf6_ai_register_source with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_ai_register_source", { body: schemas.aiSourceCreate, args: (b) => ({ p_document_id: b.document_id, p_source_version_id: b.source_version_id, p_classification: b.classification, p_access_scope: b.access_scope }), status: 201 });
}
