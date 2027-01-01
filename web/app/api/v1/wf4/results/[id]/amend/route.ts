// POST /api/v1/wf4/results/{id}/amend: QA amendment of an approved result (AT-10, DEC-14). Creates version_no + 1; the
// earlier version stays. Refused when an active CoA exists (COA_ACTIVE_LOCK) or the reason is shorter than 15 characters.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";
import { withReauth } from "@/lib/server/wf4-reauth";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  value_numeric: z.number().finite().optional().nullable(),
  value_text: z.string().trim().max(200).optional().nullable(),
  reason: z.string().trim().max(500),
  password: z.string().min(1).max(200).optional(),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const re = await withReauth(req, p.client, p.body.password, p.corr);
  if ("res" in re) return re.res;
  return wf4Call(p.client, "wf_amend_test_result", {
    p_result_id: id, p_value_numeric: p.body.value_numeric ?? null, p_value_text: p.body.value_text ?? null,
    p_reason: p.body.reason, p_reauth_at: re.at, p_correlation: p.corr,
  }, p.corr, 201);
}
