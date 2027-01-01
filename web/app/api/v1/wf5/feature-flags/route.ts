// GET /api/v1/wf5/feature-flags: flags stored in system_settings (category FEATURE_FLAG; SUPER_ADMIN).
// POST {flag_key, enabled, reason}: set a flag (SUPER_ADMIN, DEC-94 §2.5).
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  flag_key: z.string().trim().regex(/^[a-z0-9_]{3,60}$/, "lower-case letters, digits and underscores (3 to 60)"),
  enabled: z.boolean(),
  reason,
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_feature_flags", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_set_feature_flag", { p_flag_key: p.body.flag_key, p_enabled: p.body.enabled, p_reason: p.body.reason }, p.corr, 200);
}
