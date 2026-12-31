import { z } from "zod";
import { prepare, text, quantity, version } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ name: text(200), potency: quantity.nullable().optional(), expected_version: version }).strict();

// PATCH /api/v1/wf3/reference-standards/{id}: name and potency update with optimistic lock (wf_update_reference_standard).
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_update_reference_standard", {
    p_id: id, p_name: p.body.name, p_potency: p.body.potency ?? null, p_expected_version: p.body.expected_version, p_correlation: p.corr,
  }, p.corr);
}
