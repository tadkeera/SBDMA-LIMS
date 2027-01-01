// GET /api/v1/wf5/backup/restore-tests: non-destructive rehearsal results (SUPER_ADMIN).
import { prepareRead } from "@/lib/server/api";
import { readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_backup_restore_tests", {}, p.corr);
}
