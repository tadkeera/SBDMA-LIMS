import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  status: z.enum(["In_Progress","Pending_Verification","Effective_Closed","Ineffective","Cancelled"]),
  reason: optText(1000),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_set_capa_status", {
    p_capa_id: id,
    p_status: p.body.status,
    p_reason: p.body.reason,
    p_correlation: p.corr,
  }, p.corr);
}
