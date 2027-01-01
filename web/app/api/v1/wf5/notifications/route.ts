// GET /api/v1/wf5/notifications?limit=: the caller's own notifications only (PG-NOTIF-INBOX).
import { prepareRead } from "@/lib/server/api";
import { badQuery, intParam, readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const limit = intParam(req, "limit", 50, 1, 200);
  if (limit === null) return badQuery("limit", p.corr);
  return readRpc(p.client, "wf_list_my_notifications", { p_limit: limit }, p.corr);
}
