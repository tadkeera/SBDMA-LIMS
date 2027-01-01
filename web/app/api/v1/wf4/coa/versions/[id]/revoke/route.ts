// POST /api/v1/wf4/coa/versions/{id}/revoke: revoke one CoA version (AT-11). Reason at least 15 characters (DB CHECK).
// Re-authentication and a CoA Revoke e-signature are required. Optional deviation or CAPA link (DEC-14).
import { z } from "zod";
import { prepare, uuid } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";
import { withReauth } from "@/lib/server/wf4-reauth";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  reason: z.string().trim().max(500),
  deviation_id: uuid.optional().nullable(),
  capa_action_id: uuid.optional().nullable(),
  password: z.string().min(1).max(200).optional(),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const re = await withReauth(req, p.client, p.body.password, p.corr);
  if ("res" in re) return re.res;
  return wf4Call(p.client, "wf_revoke_coa_certificate", {
    p_version_id: id, p_reason: p.body.reason, p_reauth_at: re.at,
    p_deviation_id: p.body.deviation_id ?? null, p_capa_action_id: p.body.capa_action_id ?? null, p_correlation: p.corr,
  }, p.corr);
}
