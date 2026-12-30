// GET /api/v1/calibrations[?instrument_id=UUID]: calibration history (PG-RES-CALIBRATION, PG-RES-CAL-SCHED, PG-RES-PROFILE).
// Read through RPC wf_list_instrument_calibrations (INSTRUMENT_OFFICER, QA_OFFICER, DEPT_MANAGER, LAB_DIRECTOR, AUDITOR, TECH_REVIEWER). ANALYST is refused by the database.
import { fromDbError, ok, prepareRead, UUID_RE } from "@/lib/server/api";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const instrumentId = new URL(req.url).searchParams.get("instrument_id");
  if (instrumentId !== null && !UUID_RE.test(instrumentId)) return Response.json({ ok: false, error: { code: "VALIDATION", message: "instrument_id: must be a UUID" }, correlation_id: p.corr }, { status: 422 });
  const { data, error } = await p.client.rpc("wf_list_instrument_calibrations");
  if (error) return fromDbError(error, p.corr);
  const rows = ((data ?? []) as { instrument_id: string }[]).filter((r) => instrumentId === null || r.instrument_id === instrumentId);
  return ok(rows, p.corr);
}
