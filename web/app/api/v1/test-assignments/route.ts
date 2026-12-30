// GET /api/v1/test-assignments: M05 test assignments (PG-TST-ASSIGN, PG-TST-QUEUE, PG-TST-SCHEDULE). Read through RPC wf_list_test_assignments (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { fromDbError, ok, prepareRead } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_test_assignments");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
