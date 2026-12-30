// GET /api/v1/specification-versions: specification versions and approval (PG-TST-SPEC-VERSIONS read, AT-03 picker). Read through an RPC: the table has no SELECT grant (T-DB-09).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_spec_versions");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
