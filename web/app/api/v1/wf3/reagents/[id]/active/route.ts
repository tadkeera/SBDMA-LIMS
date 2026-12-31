import { z } from "zod";
import { prepare, optText } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ active: z.boolean(), reason: optText(500) }).strict();

// POST /api/v1/wf3/reagents/{id}/active: disable (only while it has no lot) or re-enable (wf_set_reagent_active). Never deletes.
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_set_reagent_active", { p_id: id, p_active: p.body.active, p_reason: p.body.reason, p_correlation: p.corr }, p.corr);
}
