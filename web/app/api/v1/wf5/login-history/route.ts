// GET /api/v1/wf5/login-history?limit=: sign-in history (PG-ADM-LOGINS; SUPER_ADMIN and AUDITOR).
import { prepareRead } from "@/lib/server/api";
import { badQuery, intParam, readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const limit = intParam(req, "limit", 200, 1, 1000);
  if (limit === null) return badQuery("limit", p.corr);
  return readRpc(p.client, "wf_list_login_history", { p_limit: limit }, p.corr);
}
