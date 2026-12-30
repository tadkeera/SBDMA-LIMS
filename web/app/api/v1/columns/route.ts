// GET /api/v1/columns: M07 chromatography columns (PG-RES-COLUMNS). Read through RPC wf_list_chromatography_columns (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_chromatography_columns");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
