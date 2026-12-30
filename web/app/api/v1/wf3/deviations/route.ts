import { z } from "zod";
import { fromDbError, ok, prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  quality_event_id: uuid,
  description: text(2000),
  severity: text(40),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_deviation", {
    p_quality_event_id: p.body.quality_event_id,
    p_description: p.body.description,
    p_severity: p.body.severity,
    p_correlation: p.corr,
  }, p.corr);
}

// GET /api/v1/wf3/deviations: deviations visible to the caller (PG-LES-DEVIATION).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_deviations", {});
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
