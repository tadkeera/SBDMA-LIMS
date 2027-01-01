// POST /api/v1/wf4/samples/{id}/technical-review: analyst or reviewer requests technical review (M11, AT-07, BR-06, BR-08).
// No e-signature at this step. Refused while an OOS case is open or tests are incomplete.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf4Call(p.client, "wf_request_technical_review", { p_sample_id: id, p_correlation: p.corr }, p.corr);
}
