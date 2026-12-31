import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

// GET /api/v1/wf3/inventory-ledger: append-only ledger, newest first (wf_list_inventory_ledger). Read only.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_inventory_ledger", { p_limit: 200 }, p.corr);
}
