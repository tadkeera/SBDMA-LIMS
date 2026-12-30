// GET /api/v1/wf3/runs/{id}/eln: ELN entries and their steps for one run (PG-LES-ELN, PG-LES-STEPS). Role and scope are enforced by wf_list_eln_entries.
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string } >};

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_eln_entries", { p_run_id: id });
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
