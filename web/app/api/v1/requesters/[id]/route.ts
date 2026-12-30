// PATCH /api/v1/requesters/{id}: update contact details or disable (active=false). No delete route exists (DEC-09).
// expected_version is required. Stale version: 409 VERSION_CONFLICT.
import { z } from "zod";
import { callGate, prepare, text, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: version,
  code: text(40),
  name: text(200),
  contact: text(300).nullable().optional(),
  active: z.boolean(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_upsert_requester", {
    p_requester_id: id, p_expected_version: p.body.expected_version, p_code: p.body.code, p_name: p.body.name,
    p_contact: p.body.contact ?? null, p_active: p.body.active, p_correlation: p.corr,
  }, p.corr);
}
