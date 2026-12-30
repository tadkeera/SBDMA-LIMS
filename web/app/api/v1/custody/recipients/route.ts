// GET /api/v1/custody/recipients: eligible handover recipients (display name and role only).
// Backed by wf_handover_recipients() (migration 0017); the caller must hold the edit permission.
import { callerFor, clientFor, fail, ok } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";

export async function GET(req: Request) {
  const corr = correlationIdFor(req);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);
  const { data, error } = await client.rpc("wf_handover_recipients");
  if (error) return fail(403, "FORBIDDEN", "Not allowed for this role.", corr);
  return ok(data ?? [], corr);
}
