import { z } from "zod";
import { prepare, prepareRead, optText, text } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  code: text(60),
  source_standard: text(200),
  scope: text(500),
}).strict();

// GET /api/v1/wf3/specifications: specification list (wf_list_specifications). ANALYST gets an empty list (GAP-3C1-ANALYST-SCOPE).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_specifications", {}, p.corr);
}

// POST /api/v1/wf3/specifications: create a specification (QA_OFFICER, wf_create_specification).
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_specification", {
    p_code: p.body.code,
    p_source_standard: p.body.source_standard,
    p_scope: p.body.scope,
    p_correlation: p.corr,
  }, p.corr);
}
