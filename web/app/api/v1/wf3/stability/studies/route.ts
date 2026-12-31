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

// GET /api/v1/wf3/stability/studies (wf_list_stability_studies). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_stability_studies", {}, p.corr);
}
