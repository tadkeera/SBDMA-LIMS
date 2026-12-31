import { z } from "zod";
import { prepare, text } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  active: z.boolean(),
  reason: text(500),
}).strict();

// POST /api/v1/wf3/specifications/{id}/active: disable or enable a specification (wf_set_specification_active).
// Nothing is deleted (DEC-09). A specification with an approved version cannot be disabled (SPEC_IN_USE, 409).
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_set_specification_active", {
    p_specification_id: id,
    p_active: p.body.active,
    p_reason: p.body.reason,
    p_correlation: p.corr,
  }, p.corr);
}
