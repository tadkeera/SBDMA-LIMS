// GET /api/v1/wf5/sessions: user sessions (SUPER_ADMIN and AUDITOR).
import { prepareRead } from "@/lib/server/api";
import { readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_user_sessions", {}, p.corr);
}
