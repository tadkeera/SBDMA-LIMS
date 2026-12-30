import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  code: text(60),
  label_en: optText(200),
  ich_zone: optText(40),
  temp_c: z.number().finite().nullable().optional(),
  rh_pct: z.number().finite().nullable().optional(),
  chamber_id: uuid.nullable().optional(),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_stability_condition", {
    p_code: p.body.code,
    p_label_en: p.body.label_en,
    p_ich_zone: p.body.ich_zone,
    p_temp_c: p.body.temp_c ?? null,
    p_rh_pct: p.body.rh_pct ?? null,
    p_chamber_id: p.body.chamber_id ?? null,
    p_correlation: p.corr,
  }, p.corr);
}
