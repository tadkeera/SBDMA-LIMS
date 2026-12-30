// POST /api/v1/samples/{id}/move: storage movement (PG-SMP-MOVEMENT). Analyst only for samples in their custody.
import { z } from "zod";
import { callRpc, prepare, text, uuid, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ expected_version: version, to_location_id: uuid, reason: text(500) });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_move_sample", {
    p_sample_id: id, p_expected_version: p.body.expected_version, p_to_location_id: p.body.to_location_id,
    p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr);
}
