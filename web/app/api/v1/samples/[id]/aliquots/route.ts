// POST /api/v1/samples/{id}/aliquots: split an accepted or registered sample (PG-SMP-ALIQUOTS).
import { z } from "zod";
import { callRpc, optText, prepare, quantity, text, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ expected_version: version, quantity, unit_code: text(20), purpose: optText(200) });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const b = p.body;
  return callRpc(p.client, "wf_create_aliquot", {
    p_parent_sample_id: id, p_expected_version: b.expected_version, p_quantity: b.quantity,
    p_unit_code: b.unit_code, p_purpose: b.purpose, p_correlation: p.corr,
  }, p.corr, 201);
}
