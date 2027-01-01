// POST /api/v1/wf4/results/{id}/review: technical, QA or final review decision with an e-signature (M11, AT-07, AT-09).
// Re-authentication runs first (server-side, 401 REAUTH_REQUIRED). Roles and separation of duties are enforced in the DB.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";
import { withReauth } from "@/lib/server/wf4-reauth";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  review_type: z.enum(["TECHNICAL", "QA", "FINAL"]),
  decision: z.enum(["APPROVED_TECH", "RETURNED", "APPROVED_QA", "REJECTED_QA", "APPROVED_FINAL"]),
  meaning: z.enum(["Technical Review", "Quality Approval", "Final Approval"]),
  comments: z.string().trim().max(1000).optional(),
  password: z.string().min(1).max(200).optional(),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const re = await withReauth(req, p.client, p.body.password, p.corr);
  if ("res" in re) return re.res;
  return wf4Call(p.client, "wf_review_result", {
    p_result_id: id, p_review_type: p.body.review_type, p_decision: p.body.decision, p_comments: p.body.comments ?? null,
    p_meaning: p.body.meaning, p_reauth_at: re.at, p_correlation: p.corr,
  }, p.corr, 201);
}
