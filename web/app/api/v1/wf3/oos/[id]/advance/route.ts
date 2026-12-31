import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  phase: z.enum(["Phase_II","Closed"]),
  root_cause: optText(1000),
  disposition: optText(1000),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_oos_advance", {
    p_oos_id: id,
    p_phase: p.body.phase,
    p_root_cause: p.body.root_cause,
    p_disposition: p.body.disposition,
    p_correlation: p.corr,
  }, p.corr);
}
