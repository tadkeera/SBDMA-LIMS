// PATCH /api/v1/matrix-links/{id}: update a link (same rules as POST). expected_version is required. Stale: 409.
import { z } from "zod";
import { callGate, prepare, uuid, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  expected_version: version,
  product_id: uuid,
  test_method_version_id: uuid,
  specification_id: uuid.nullable().optional(),
  reference_id: uuid.nullable().optional(),
  approval_status: z.enum(["Draft", "Approved"]),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_set_matrix_link", {
    p_link_id: id, p_expected_version: p.body.expected_version, p_product_id: p.body.product_id,
    p_test_method_version_id: p.body.test_method_version_id, p_specification_id: p.body.specification_id ?? null,
    p_reference_id: p.body.reference_id ?? null, p_approval_status: p.body.approval_status, p_correlation: p.corr,
  }, p.corr);
}
