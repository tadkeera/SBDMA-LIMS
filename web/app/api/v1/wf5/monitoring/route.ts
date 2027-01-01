// GET /api/v1/wf5/monitoring?limit=: monitoring snapshots (SUPER_ADMIN).
// POST {}: capture a snapshot. Metrics are computed in the database, never taken from the caller.
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { badQuery, intParam, readRpc, writeRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const limit = intParam(req, "limit", 50, 1, 500);
  if (limit === null) return badQuery("limit", p.corr);
  return readRpc(p.client, "wf_list_monitoring_snapshots", { p_limit: limit }, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, z.object({}));
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_capture_monitoring_snapshot", {}, p.corr, 201);
}
