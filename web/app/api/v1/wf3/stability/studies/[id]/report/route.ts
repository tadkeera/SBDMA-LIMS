import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/v1/wf3/stability/studies/[id]/report (wf_stability_report). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_stability_report", { p_study_id: id }, p.corr);
}
