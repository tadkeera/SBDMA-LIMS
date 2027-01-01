import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/regulatory/references (station 6D-FIX, DEC-109, GAP-6C1-03). Calls wf6_list_regulatory_references.
// Restricted access_class rows are hidden from ANALYST. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_list_regulatory_references", { args: {} });
}

// POST /api/v1/wf6/regulatory/references (station 6B, DEC-105). Calls wf6_record_regulatory_reference with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_record_regulatory_reference", { body: schemas.regRefCreate, args: (b) => ({ p_edition_id: b.edition_id, p_document_ref: b.document_ref, p_monograph_ref: b.monograph_ref, p_section_ref: b.section_ref, p_page_ref: b.page_ref, p_content_uri: b.content_uri, p_checksum: b.checksum, p_access_class: b.access_class }), status: 201 });
}
