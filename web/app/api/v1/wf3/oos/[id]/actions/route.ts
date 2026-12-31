import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  action_type: text(120),
  owner: optText(120),
  due_date: isoDate.nullable().optional(),
}).strict();

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_add_oos_action", {
    p_oos_id: id,
    p_action_type: p.body.action_type,
    p_owner: p.body.owner,
    p_due_date: p.body.due_date ?? null,
    p_correlation: p.corr,
  }, p.corr);
}

// GET /api/v1/wf3/oos/{id}/actions: investigation actions of one OOS case (wf_list_investigation_actions; ANALYST refused). 3C-2.
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_investigation_actions", { p_oos_id: id }, p.corr);
}
