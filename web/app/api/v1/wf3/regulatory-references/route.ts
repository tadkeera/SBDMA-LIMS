import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

// GET /api/v1/wf3/regulatory-references: references available for linking (wf_list_regulatory_references).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_regulatory_references", {}, p.corr);
}
