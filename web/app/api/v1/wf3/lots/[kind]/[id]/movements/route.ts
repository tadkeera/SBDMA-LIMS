import { z } from "zod";
import { prepare, optText, quantity } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";
import { lotKind } from "@/lib/server/wf3-kind";

type Ctx = { params: Promise<{ kind: string; id: string }> };
const body = z.object({
  direction: z.enum(["IN", "OUT", "DISPOSE"]),
  quantity: quantity,
  reason: optText(500),
}).strict();

// POST /api/v1/wf3/lots/{kind}/{id}/movements: append-only ledger entry (wf_record_lot_movement, DEC-09).
// Refusals (expired, quarantined, insufficient balance) return 409 with the code and write an audit row.
export async function POST(req: Request, ctx: Ctx) {
  const { kind, id } = await ctx.params;
  const k = lotKind(kind);
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  if (!k) return Response.json({ ok: false, error: { code: "KIND_INVALID", message: "kind must be reagent or standard" }, correlation_id: p.corr }, { status: 422 });
  return wf3Call(p.client, "wf_record_lot_movement", {
    p_kind: k, p_lot_id: id, p_direction: p.body.direction, p_quantity: p.body.quantity, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr);
}
