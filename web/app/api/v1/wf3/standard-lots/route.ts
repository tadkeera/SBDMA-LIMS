import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  standard_id: uuid,
  lot_no: text(80),
  valid_until: isoDate,
  coa_document_id: uuid.nullable().optional(),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_register_standard_lot", {
    p_standard_id: p.body.standard_id,
    p_lot_no: p.body.lot_no,
    p_valid_until: p.body.valid_until,
    p_coa_document_id: p.body.coa_document_id ?? null,
    p_correlation: p.corr,
  }, p.corr);
}
