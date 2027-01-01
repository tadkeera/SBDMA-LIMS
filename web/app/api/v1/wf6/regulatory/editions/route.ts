import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/regulatory/editions (station 6B, DEC-105). Calls wf6_list_regulatory_editions with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_list_regulatory_editions", { query: schemas.regEditionsQuery, args: (q) => ({ p_source_id: q.source_id ?? null }) });
}

// POST /api/v1/wf6/regulatory/editions (station 6B, DEC-105). Calls wf6_create_regulatory_edition with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_create_regulatory_edition", { body: schemas.regEditionCreate, args: (b) => ({ p_source_id: b.source_id, p_edition_label: b.edition_label, p_publication_date: b.publication_date, p_effective_from: b.effective_from, p_effective_to: b.effective_to, p_access_status: b.access_status, p_license_reference: b.license_reference }), status: 201 });
}
