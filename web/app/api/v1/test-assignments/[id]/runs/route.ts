// POST /api/v1/test-assignments/{id}/runs: start a test run (AT-04, AT-05, PG-LES-RUN gate).
// The database checks the calendar: expired or failed calibration, missing competency or authorization, wrong analyst.
import { z } from "zod";
import { callGate, prepare, uuid } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ instrument_id: uuid.nullable().optional() });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callGate(p.client, "wf_start_test_run", {
    p_assignment_id: id, p_instrument_id: p.body.instrument_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
