import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  parameter: text(80),
  comparator: z.enum(["BETWEEN","GE","LE","QUALITATIVE"]),
  lower: z.number().finite().nullable().optional(),
  upper: z.number().finite().nullable().optional(),
  unit_id: uuid.nullable().optional(),
  qualitative_rule: optText(300),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_set_spec_limit", {
    p_spec_version_id: id,
    p_parameter: p.body.parameter,
    p_comparator: p.body.comparator,
    p_lower: p.body.lower ?? null,
    p_upper: p.body.upper ?? null,
    p_unit_id: p.body.unit_id ?? null,
    p_qualitative_rule: p.body.qualitative_rule,
    p_correlation: p.corr,
  }, p.corr);
}
