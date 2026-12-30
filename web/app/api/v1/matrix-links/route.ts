// POST /api/v1/matrix-links: create a product-to-method/spec link (PG-PRD-TEST-MATRIX, M03). Roles: QA_OFFICER, DEPT_MANAGER.
// Approved requires QA_OFFICER (403 APPROVAL_REQUIRES_QA), an Effective method version (422) and an approved, in-effect spec version (422).
import { z } from "zod";
import { callGate, callRpc, prepare, prepareRead, uuid } from "@/lib/server/api";

const body = z.object({
  product_id: uuid,
  test_method_version_id: uuid,
  specification_id: uuid.nullable().optional(),
  reference_id: uuid.nullable().optional(),
  approval_status: z.enum(["Draft", "Approved"]),
});

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callGate(p.client, "wf_set_matrix_link", {
    p_link_id: null, p_expected_version: null, p_product_id: p.body.product_id,
    p_test_method_version_id: p.body.test_method_version_id, p_specification_id: p.body.specification_id ?? null,
    p_reference_id: p.body.reference_id ?? null, p_approval_status: p.body.approval_status, p_correlation: p.corr,
  }, p.corr, 201);
}

// GET: read list through the role-checked RPC wf_list_matrix_links (DEC-67). ANALYST is refused by the database (403).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_list_matrix_links", {}, p.corr);
}
