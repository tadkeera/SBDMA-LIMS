import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  deviation_id: uuid,
  action: text(2000),
  owner_id: uuid,
  due_date: isoDate,
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_capa", {
    p_deviation_id: p.body.deviation_id,
    p_action: p.body.action,
    p_owner_id: p.body.owner_id,
    p_due_date: p.body.due_date,
    p_correlation: p.corr,
  }, p.corr);
}
