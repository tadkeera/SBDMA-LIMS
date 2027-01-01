// GET /api/v1/wf4/review/queue: review queue for the M11 screens (read only, DEC-87, migration 0043).
// Roles are enforced in wf_list_review_queue (wf_require_role). Analysts and SUPER_ADMIN are refused there.
import { prepareRead } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf4Call(p.client, "wf_list_review_queue", {}, p.corr);
}
