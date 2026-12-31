import { z } from "zod";
import { prepare, prepareRead, uuid } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  reference_id: uuid,
  approval_status: z.enum(["Pending", "Approved"]),
}).strict();

// GET /api/v1/wf3/specifications/{id}/regulatory-links (wf_list_spec_regulatory_links).
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_spec_regulatory_links", { p_specification_id: id }, p.corr);
}

// POST: link a regulatory reference to the specification (QA_OFFICER, wf_link_spec_regulatory). Status is PROVISIONAL.
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_link_spec_regulatory", {
    p_specification_id: id,
    p_reference_id: p.body.reference_id,
    p_approval_status: p.body.approval_status,
    p_correlation: p.corr,
  }, p.corr);
}
