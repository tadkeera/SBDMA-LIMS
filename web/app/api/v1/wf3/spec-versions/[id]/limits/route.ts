import { z } from "zod";
import { prepare, prepareRead, optText, text, uuid } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const NUM = z.number().finite().nullable().optional();
const body = z.object({
  parameter: text(80),
  comparator: z.enum(["BETWEEN", "GE", "LE", "QUALITATIVE"]),
  lower: NUM,
  upper: NUM,
  unit_id: uuid.nullable().optional(),
  qualitative_rule: optText(300),
}).strict();

// GET /api/v1/wf3/spec-versions/{id}/limits: limits of one version with the unit code (wf_list_spec_limits).
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_spec_limits", { p_spec_version_id: id }, p.corr);
}

// POST /api/v1/wf3/spec-versions/{id}/limits: add a limit to a draft version (QA_OFFICER, wf_set_spec_limit).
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
