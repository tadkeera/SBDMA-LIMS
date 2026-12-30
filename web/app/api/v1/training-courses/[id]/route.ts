// PATCH /api/v1/training-courses/{id}: update title, description or active flag (PG-TRN-COURSES, M13).
// expected_version is required. Stale version: 409 VERSION_CONFLICT. Courses are deactivated, never deleted.
import { z } from "zod";
import { callGate, prepare, text, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: version,
  title: text(200).optional(),
  description: text(2000).nullable().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_update_training_course", {
    p_course_id: id, p_expected_version: p.body.expected_version, p_title: p.body.title ?? null,
    p_description: p.body.description ?? null, p_active: p.body.active ?? null, p_correlation: p.corr,
  }, p.corr);
}
