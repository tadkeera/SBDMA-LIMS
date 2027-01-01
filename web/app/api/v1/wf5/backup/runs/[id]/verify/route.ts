// POST /api/v1/wf5/backup/runs/{id}/verify {}: non-destructive rehearsal. Returns "PASS" or "FAIL". Nothing live is written.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, z.object({}), id);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_verify_logical_snapshot", { p_backup_run_id: id }, p.corr, 200);
}
