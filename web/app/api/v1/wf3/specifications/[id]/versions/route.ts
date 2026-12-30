import { z } from "zod";
import { prepare, prepareRead, text, optText, isoDate } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  version_label: text(40),
  effective_from: isoDate.nullable().optional(),
  effective_to: isoDate.nullable().optional(),
}).strict();

// GET /api/v1/wf3/specifications/{id}/versions: versions of one specification (wf_list_spec_versions).
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_spec_versions", { p_specification_id: id }, p.corr);
}

// POST /api/v1/wf3/specifications/{id}/versions: new draft version (wf_create_spec_version).
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_spec_version", {
    p_specification_id: id,
    p_version_label: p.body.version_label,
    p_effective_from: p.body.effective_from ?? null,
    p_effective_to: p.body.effective_to ?? null,
    p_correlation: p.corr,
  }, p.corr);
}
