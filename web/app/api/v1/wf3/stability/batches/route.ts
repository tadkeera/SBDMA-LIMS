import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

// GET /api/v1/wf3/stability/batches (wf_list_stability_batches). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_stability_batches", {}, p.corr);
}
