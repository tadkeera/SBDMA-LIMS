// POST /api/v1/instruments/{id}/calibrations: record a calibration (PG-RES-CALIBRATION, M07, INSTRUMENT_OFFICER).
// A passing calibration needs a CALIBRATION_CERT document uploaded first (POST /api/v1/evidence). A failed one blocks the instrument.
import { z } from "zod";
import { callRpc, isoDateTime, prepare, uuid } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  performed_at: isoDateTime,
  due_at: isoDateTime,
  outcome: z.enum(["PASS", "FAIL"]),
  certificate_document_id: uuid,
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_record_calibration", {
    p_instrument_id: id, p_performed_at: p.body.performed_at, p_due_at: p.body.due_at, p_outcome: p.body.outcome,
    p_certificate_document_id: p.body.certificate_document_id, p_correlation: p.corr,
  }, p.corr, 201);
}
