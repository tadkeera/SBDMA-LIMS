import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  target: text(80),
  condition_id: uuid,
  chamber_id: uuid,
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_add_stability_timepoint", {
    p_study_id: id,
    p_target: p.body.target,
    p_condition_id: p.body.condition_id,
    p_chamber_id: p.body.chamber_id,
    p_correlation: p.corr,
  }, p.corr);
}

// GET /api/v1/wf3/stability/studies/[id]/timepoints (wf_list_stability_timepoints). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_stability_timepoints", { p_study_id: id }, p.corr);
}
