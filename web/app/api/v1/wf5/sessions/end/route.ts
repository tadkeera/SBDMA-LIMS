// POST /api/v1/wf5/sessions/end {}: end the caller's most recent ACTIVE session (GAP-W5-SESSION-END, 0046).
// Another user's session cannot be ended from here. Send an empty JSON object as the body.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { writeRpc } from "@/lib/server/wf5";

export async function POST(req: Request) {
  const p = await prepare(req, z.object({}));
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_end_my_session", {}, p.corr, 200);
}
