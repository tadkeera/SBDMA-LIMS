import { limitOf, wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/ai/pdf-drafts (station 6B, DEC-105). Calls wf6_ai_list_pdf_drafts with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_list_pdf_drafts", { query: schemas.limitQuery, args: (q) => ({ p_limit: limitOf(q) }) });
}

// POST /api/v1/wf6/ai/pdf-drafts (station 6B, DEC-105). Calls wf6_ai_save_pdf_draft with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_ai_save_pdf_draft", { body: schemas.aiPdfDraft, args: (b) => ({ p_document_ref: b.document_ref, p_payload: b.payload, p_reason: b.reason }), status: 201 });
}
