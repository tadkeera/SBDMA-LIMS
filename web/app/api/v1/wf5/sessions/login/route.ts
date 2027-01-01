// POST /api/v1/wf5/sessions/login {client_label?}: record a successful sign-in for the caller (wf_record_login_event).
// Failed attempts are not captured here (GAP-W5-LOGIN-FAILED-CAPTURE, deferred to pre-production).
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { writeRpc } from "@/lib/server/wf5";

const body = z.object({ client_label: z.string().trim().max(120).optional() });

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_record_login_event", { p_client_label: p.body.client_label ?? null }, p.corr, 201);
}
