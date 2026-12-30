// GET /api/v1/departments: department directory (PG-DEPT-DIR, read by every role with view).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("departments").select("id, code, name, manager_id, site_id, version").order("code");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
