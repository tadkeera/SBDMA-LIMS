// GET /api/v1/wf5/audit?limit=&entity=: audit events (PG-ADM-AUDIT, PG-RPT-AUDIT). SUPER_ADMIN and AUDITOR (wf_list_audit_events).
import { prepareRead } from "@/lib/server/api";
import { badQuery, intParam, readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const limit = intParam(req, "limit", 200, 1, 1000);
  if (limit === null) return badQuery("limit", p.corr);
  const entity = new URL(req.url).searchParams.get("entity");
  return readRpc(p.client, "wf_list_audit_events", { p_limit: limit, p_entity: entity && entity.length <= 60 ? entity : null }, p.corr);
}
