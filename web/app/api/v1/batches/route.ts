// POST /api/v1/batches: register a batch (PG-PRD-BATCH, M03). Roles: RECEPTION_OFFICER, DEPT_MANAGER, QA_OFFICER (DB decides).
// Duplicate batch number for the product: 409 DUPLICATE_BATCH. No 200 for a refusal.
import { z } from "zod";
import { callGate, callRpc, isoDate, prepare, prepareRead, text, uuid } from "@/lib/server/api";

const body = z.object({
  product_id: uuid,
  batch_no: text(60),
  mfg_date: isoDate.nullable().optional(),
  expiry_date: isoDate.nullable().optional(),
});

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callGate(p.client, "wf_create_batch", {
    p_product_id: p.body.product_id, p_batch_no: p.body.batch_no,
    p_mfg_date: p.body.mfg_date ?? null, p_expiry_date: p.body.expiry_date ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}

// GET: read list through the role-checked RPC wf_list_batches (DEC-67). ANALYST is refused by the database (403).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_list_batches", {}, p.corr);
}
