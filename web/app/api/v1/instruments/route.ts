// GET /api/v1/instruments (register, PG-RES-INSTRUMENTS) and POST (register a new instrument, INSTRUMENT_OFFICER).
// A new instrument starts as Calibration_Expired until a passing calibration is recorded.
import { z } from "zod";
import { callRpc, fromDbError, ok, optText, prepare, prepareRead, text, uuid } from "@/lib/server/api";

const body = z.object({
  asset_code: text(40),
  model: optText(120),
  serial_no: optText(80),
  department_id: uuid.nullable().optional(),
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("instruments")
    .select("id, asset_code, serial_no, model, department_id, status, version").order("asset_code");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_instrument", {
    p_asset_code: p.body.asset_code, p_model: p.body.model, p_serial_no: p.body.serial_no,
    p_department_id: p.body.department_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
