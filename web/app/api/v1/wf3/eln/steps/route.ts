// POST /api/v1/wf3/eln/steps: record one ELN step for an assigned run (PG-LES-STEPS).
// Step order, duplicate and scope rules are enforced by wf_record_eln_step (STEP_EXISTS, NOT_ASSIGNED).
import { z } from "zod";
import { prepare, text, uuid } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  run_id: uuid,
  step_no: z.number().int().min(1).max(100000),
  content: text(4000),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_record_eln_step", {
    p_run_id: p.body.run_id,
    p_step_no: p.body.step_no,
    p_content: p.body.content,
    p_correlation: p.corr,
  }, p.corr, 201);
}
