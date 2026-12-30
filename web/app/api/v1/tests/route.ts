// GET /api/v1/tests: test catalogue (PG-TST-CATALOG, PG-TST-ASSIGN picker). Read through an RPC: the table has no SELECT grant (T-DB-09).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_test_definitions");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
