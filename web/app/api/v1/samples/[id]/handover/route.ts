// POST /api/v1/samples/{id}/handover: chain-of-custody handover (AT-30). Only the current custodian may hand over.
import { z } from "zod";
import { callRpc, optText, prepare, sealStatus, uuid, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  expected_version: version, to_user_id: uuid, to_location_id: uuid, seal_status: sealStatus, notes: optText(500),
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const b = p.body;
  return callRpc(p.client, "wf_handover_custody", {
    p_sample_id: id, p_expected_version: b.expected_version, p_to_user_id: b.to_user_id,
    p_to_location_id: b.to_location_id, p_seal_status: b.seal_status, p_notes: b.notes, p_correlation: p.corr,
  }, p.corr, 201);
}
