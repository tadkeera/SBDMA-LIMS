// GET /api/v1/wf3/runs?assignment_id=: test runs visible to the caller (PG-LES-MY-WORK, PG-LES-RUN, PG-LES-HISTORY).
// Role and scope are enforced by wf_list_test_runs (ANALYST sees own assignments only). This route only checks the input shape.
import { fail, fromDbError, ok, prepareRead } from "@/lib/server/api";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const raw = new URL(req.url).searchParams.get("assignment_id") || null;
  if (raw !== null && !UUID_RE.test(raw)) return fail(422, "VALIDATION", "assignment_id must be a UUID", p.corr);
  const { data, error } = await p.client.rpc("wf_list_test_runs", { p_assignment_id: raw });
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
