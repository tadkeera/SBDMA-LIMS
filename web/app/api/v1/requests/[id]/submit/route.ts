// POST /api/v1/requests/{id}/submit: Draft -> Submitted (optimistic lock on version).
import { z } from "zod";
import { callRpc, prepare, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ expected_version: version });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_submit_request", {
    p_request_id: id, p_expected_version: p.body.expected_version, p_correlation: p.corr,
  }, p.corr);
}
