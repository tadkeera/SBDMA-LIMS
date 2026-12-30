// POST /api/v1/samples/{id}/assignments: assign a test (AT-03, AT-05, PG-TST-ASSIGN). DEPT_MANAGER only.
// Refusals: 422 (spec, method, qualification or calibration gate), 409 (already assigned, state), 403 (scope or role).
import { z } from "zod";
import { callGate, prepare, uuid, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: version,
  test_id: uuid,
  method_version_id: uuid,
  spec_version_id: uuid,
  analyst_id: uuid,
  instrument_id: uuid.nullable().optional(),
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_assign_test", {
    p_sample_id: id, p_expected_version: p.body.expected_version, p_test_id: p.body.test_id,
    p_method_version_id: p.body.method_version_id, p_spec_version_id: p.body.spec_version_id,
    p_analyst_id: p.body.analyst_id, p_instrument_id: p.body.instrument_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
