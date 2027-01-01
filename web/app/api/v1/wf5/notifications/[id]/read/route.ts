// POST /api/v1/wf5/notifications/{id}/read {}: mark the caller's own unread notification as read.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, z.object({}), id);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_mark_notification_read", { p_notification_id: id }, p.corr, 200);
}
