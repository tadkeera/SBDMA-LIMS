// GET /api/v1/wf5/documents/{id}/sop: SOP assignments for one document.
// POST {user_id, due_at, reason}: assign the SOP to an active user (QA_OFFICER or TRAINING_COORDINATOR; duplicates refused).
import { z } from "zod";
import { isoDateTime, prepare, prepareRead, uuid } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ user_id: uuid, due_at: isoDateTime, reason });

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_sop_assignments", { p_document_id: id }, p.corr);
}

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_assign_sop", {
    p_document_id: id, p_user_id: p.body.user_id, p_due_at: p.body.due_at, p_reason: p.body.reason,
  }, p.corr, 201);
}
