import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  code: text(60),
  title: text(200),
  study_type: text(60),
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
