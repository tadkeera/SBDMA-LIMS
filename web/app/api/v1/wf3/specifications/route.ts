import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  code: text(60),
  source_standard: optText(200),
  scope: optText(500),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_specification", {
    p_code: p.body.code,
    p_source_standard: p.body.source_standard,
    p_scope: p.body.scope,
    p_correlation: p.corr,
  }, p.corr);
}
