// GET /api/v1/wf5/backup/runs: PROVISIONAL logical snapshots (SUPER_ADMIN).
// POST {reason}: record a SIMULATED logical snapshot (free-plan demo, AT-14). The UI must say rpo_rto targets are production-only.
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_backup_runs", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, z.object({ reason }));
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_run_logical_snapshot", { p_reason: p.body.reason }, p.corr, 201);
}
