import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  reagent_id: uuid,
  lot_no: text(80),
  expiry_at: isoDateTime,
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_register_reagent_lot", {
    p_reagent_id: p.body.reagent_id,
    p_lot_no: p.body.lot_no,
    p_expiry_at: p.body.expiry_at,
    p_correlation: p.corr,
  }, p.corr);
}
