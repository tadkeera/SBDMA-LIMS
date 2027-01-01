// GET /api/v1/wf5/users: user list (PG-ADM-USERS, SUPER_ADMIN only). Create and deactivate are deferred (GAP-W5-USER-WRITES).
import { prepareRead } from "@/lib/server/api";
import { readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_users", {}, p.corr);
}
