// GET /api/v1/wf4/coa/{id}: one CoA certificate with its versions (M12). Never returns a verification key.
import { prepareRead } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf4Call(p.client, "wf_get_coa_certificate", { p_certificate_id: id }, p.corr);
}
