import { z } from "zod";
import { prepare, prepareRead, uuid, text, optText, isoDate, isoDateTime, quantity, sealStatus } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  run_id: uuid,
  test_definition_id: uuid,
  value_numeric: z.number().finite().nullable().optional(),
  value_text: optText(200),
  qualifier: optText(20),
  unit_id: uuid.nullable().optional(),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_record_test_result", {
    p_run_id: p.body.run_id,
    p_test_definition_id: p.body.test_definition_id,
    p_value_numeric: p.body.value_numeric ?? null,
    p_value_text: p.body.value_text,
    p_qualifier: p.body.qualifier,
    p_unit_id: p.body.unit_id ?? null,
    p_correlation: p.corr,
  }, p.corr);
}
