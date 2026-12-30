// POST /api/v1/custody/{id}/acknowledge: recipient acknowledges a handover (AT-30). A seal mismatch opens a quality
// event, holds the sample and notifies QA (AT-32). {id} is the handover custody event id.
import { z } from "zod";
import { callRpc, optText, prepare, sealStatus, uuid } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  observed_seal_status: sealStatus,
  condition_code: z.string().trim().regex(/^[A-Z_]{2,40}$/, "upper case letters and underscores").optional().nullable()
    .transform((v) => (v ? v : null)),
  notes: optText(500),
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const b = p.body;
  return callRpc(p.client, "wf_acknowledge_custody", {
    p_handover_event_id: id, p_observed_seal_status: b.observed_seal_status,
    p_condition_code: b.condition_code, p_notes: b.notes, p_correlation: p.corr,
  }, p.corr, 201);
}
