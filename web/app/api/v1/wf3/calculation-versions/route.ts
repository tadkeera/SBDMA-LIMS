// GET /api/v1/wf3/calculation-versions: formula versions (wf_list_calculation_versions; ANALYST and AI_SERVICE refused). 3C-2, replaces a direct SELECT.
import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_calculation_versions", {}, p.corr);
}
