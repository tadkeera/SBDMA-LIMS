import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  code: text(60),
  title: text(200),
  study_type: z.enum(["LONG_TERM", "ACCELERATED", "INTERMEDIATE", "IN_USE", "PHOTOVALIDATION", "OTHER"]),
  version_label: optText(40),
  document_id: uuid.nullable().optional(),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_stability_protocol", {
    p_code: p.body.code,
    p_title: p.body.title,
    p_study_type: p.body.study_type,
    p_version_label: p.body.version_label,
    p_document_id: p.body.document_id ?? null,
    p_correlation: p.corr,
  }, p.corr);
}

// GET /api/v1/wf3/stability/protocols (wf_list_stability_protocols). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_stability_protocols", {}, p.corr);
}
