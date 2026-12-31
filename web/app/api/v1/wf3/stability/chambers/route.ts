import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  chamber_code: text(60),
  name: optText(200),
  site_id: uuid.nullable().optional(),
  temp_target_c: z.number().finite(),
  temp_tolerance_c: z.number().finite(),
  rh_target_pct: z.number().finite(),
  rh_tolerance_pct: z.number().finite(),
  instrument_id: uuid.nullable().optional(),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_stability_chamber", {
    p_chamber_code: p.body.chamber_code,
    p_name: p.body.name,
    p_site_id: p.body.site_id ?? null,
    p_temp_target_c: p.body.temp_target_c,
    p_temp_tolerance_c: p.body.temp_tolerance_c,
    p_rh_target_pct: p.body.rh_target_pct,
    p_rh_tolerance_pct: p.body.rh_tolerance_pct,
    p_instrument_id: p.body.instrument_id ?? null,
    p_correlation: p.corr,
  }, p.corr);
}

// GET /api/v1/wf3/stability/chambers (wf_list_stability_chambers). Read only (Station 3C-5, migration 0038). Role checks are in the DB.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_stability_chambers", {}, p.corr);
}
