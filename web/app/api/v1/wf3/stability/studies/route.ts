import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  protocol_id: uuid,
  product_id: uuid,
  batch_id: uuid,
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_stability_study", {
    p_protocol_id: p.body.protocol_id,
    p_product_id: p.body.product_id,
    p_batch_id: p.body.batch_id,
    p_correlation: p.corr,
  }, p.corr);
}
