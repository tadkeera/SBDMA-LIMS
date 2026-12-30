// POST /api/v1/requests/{id}/receive: receive a sample against a Submitted request (AT-01, AT-02; RECEPTION_OFFICER).
import { z } from "zod";
import { callRpc, optText, prepare, quantity, sealStatus, text, uuid } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  type: text(60),
  product_id: uuid,
  batch_id: uuid,
  quantity,
  unit_code: text(20),
  seal_status: sealStatus,
  location_id: uuid,
  duplicate_justification: optText(500),
  notes: optText(500),
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const b = p.body;
  return callRpc(p.client, "wf_receive_sample", {
    p_request_id: id, p_type: b.type, p_product_id: b.product_id, p_batch_id: b.batch_id,
    p_quantity: b.quantity, p_unit_code: b.unit_code, p_seal_status: b.seal_status, p_location_id: b.location_id,
    p_duplicate_justification: b.duplicate_justification, p_notes: b.notes, p_correlation: p.corr,
  }, p.corr, 201);
}
