import { z } from "zod";
import { prepare, uuid, text, optText, isoDateTime, quantity } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";
import { lotKind } from "@/lib/server/wf3-kind";

const body = z.object({
  kind: z.enum(["reagent", "standard"]),
  item_id: uuid,
  lot_no: text(80),
  expiry_at: isoDateTime,
  quantity: quantity,
  reason: optText(500),
  coa_document_id: uuid.nullable().optional(),
}).strict();

// POST /api/v1/wf3/receipts: new lot and its IN movement in one transaction (wf_receive_lot). INVENTORY_OFFICER only.
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const k = lotKind(p.body.kind);
  if (!k) return Response.json({ ok: false, error: { code: "KIND_INVALID", message: "kind must be reagent or standard" }, correlation_id: p.corr }, { status: 422 });
  return wf3Call(p.client, "wf_receive_lot", {
    p_kind: k, p_item_id: p.body.item_id, p_lot_no: p.body.lot_no, p_expiry: p.body.expiry_at, p_quantity: p.body.quantity,
    p_reason: p.body.reason, p_coa_document_id: p.body.coa_document_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
