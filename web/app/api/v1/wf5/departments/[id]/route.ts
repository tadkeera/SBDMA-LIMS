// PATCH /api/v1/wf5/departments/{id} {expected_version, name, manager_user_id?, reason}: uses the Wave 2 function (0021)
// wf_update_department(uuid,integer,text,uuid,text,uuid). The version check makes a stale write return 409.
import { z } from "zod";
import { prepare, uuid } from "@/lib/server/api";
import { reason, writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: z.number().int().min(1),
  name: z.string().trim().min(1).max(120),
  manager_user_id: uuid.nullable().optional(),
  reason,
});

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_update_department", {
    p_department_id: id, p_expected_version: p.body.expected_version, p_name: p.body.name,
    p_manager_user_id: p.body.manager_user_id ?? null, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr, 200);
}
