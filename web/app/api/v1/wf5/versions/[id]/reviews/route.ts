// GET /api/v1/wf5/versions/{id}/reviews: reviews of one document version.
// POST {decision, comment?}: record a review (TECH_REVIEWER or QA_OFFICER). Decisions are checked by the database.
import { z } from "zod";
import { prepare, prepareRead, text } from "@/lib/server/api";
import { readRpc, writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ decision: text(40), comment: z.string().trim().max(500).optional() });

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_document_reviews", { p_version_id: id }, p.corr);
}

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_record_document_review", { p_version_id: id, p_decision: p.body.decision, p_comment: p.body.comment ?? null }, p.corr, 201);
}
