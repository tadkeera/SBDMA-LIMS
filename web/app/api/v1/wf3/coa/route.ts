import { z } from "zod";
import { prepare, prepareRead, uuid, text } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  standard_id: uuid,
  title: text(200),
  version_label: text(40),
  content_hash: z.string().trim().regex(/^[0-9a-f]{64}$/, "must be a lowercase SHA-256 hex digest"),
}).strict();

// GET /api/v1/wf3/coa: CoA register (wf_list_coa). Metadata and SHA-256 only.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_coa", {}, p.corr);
}

// POST /api/v1/wf3/coa: record a CoA for a reference standard (wf_record_coa). INVENTORY_OFFICER or QA_OFFICER.
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_record_coa", {
    p_standard_id: p.body.standard_id, p_title: p.body.title, p_version_label: p.body.version_label, p_content_hash: p.body.content_hash, p_correlation: p.corr,
  }, p.corr, 201);
}
