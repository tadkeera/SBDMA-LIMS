import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/regulatory/reviews (station 6B, DEC-105). Calls wf6_list_regulatory_reviews with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_list_regulatory_reviews", { query: schemas.regReviewsQuery, args: (q) => ({ p_edition_id: q.edition_id ?? null }) });
}

// POST /api/v1/wf6/regulatory/reviews (station 6B, DEC-105). Calls wf6_record_regulatory_review with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_record_regulatory_review", { body: schemas.regReviewCreate, args: (b) => ({ p_edition_id: b.edition_id, p_change_summary: b.change_summary, p_impact_assessment: b.impact_assessment, p_decision: b.decision }), status: 201 });
}
