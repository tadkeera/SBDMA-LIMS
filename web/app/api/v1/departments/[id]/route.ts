// PATCH /api/v1/departments/{id}: name and manager (PG-DEPT-CONFIG, M04). Only the fields that exist in the schema.
// manager_user_id is required as a key (uuid or null) so that omitting it can never clear the manager by accident.
// The reason is written to audit_events with the old and new values. Stale version: 409. Other department: 403.
import { z } from "zod";
import { callGate, prepare, text, uuid, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: version,
  name: text(120).optional(),
  manager_user_id: uuid.nullable(),
  reason: text(500).refine((v) => v.length >= 5, "at least 5 characters required"),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_update_department", {
    p_department_id: id, p_expected_version: p.body.expected_version, p_name: p.body.name ?? null,
    p_manager_user_id: p.body.manager_user_id, p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr);
}
