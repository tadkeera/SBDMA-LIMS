import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/regulatory/sources (station 6B, DEC-105). Calls wf6_list_regulatory_sources with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_list_regulatory_sources", { args: {} });
}

// POST /api/v1/wf6/regulatory/sources (station 6B, DEC-105). Calls wf6_create_regulatory_source with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_create_regulatory_source", { body: schemas.regSourceCreate, args: (b) => ({ p_code: b.code, p_name: b.name, p_publisher: b.publisher, p_source_type: b.source_type, p_source_category: b.source_category }), status: 201 });
}
