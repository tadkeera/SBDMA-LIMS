// GET /api/v1/samples: sample list for the queue and assignment screens (PG-TST-ASSIGN, PG-DEPT-QUEUE, PG-DEPT-DASH).
// Direct read through the caller's session: samples has SELECT to authenticated (migration 0007) and RLS applies (ANALYST sees assigned samples only, DEC-68).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("samples")
    .select("id, sample_no, status, type, product_id, batch_id, version").order("sample_no").limit(500);
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
