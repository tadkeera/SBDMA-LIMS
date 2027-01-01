// GET /api/v1/wf5/settings: system settings (SUPER_ADMIN and AUDITOR).
// POST {setting_key, value, reason}: change one setting (SUPER_ADMIN). The three locked baseline keys return LOCKED_SETTING (409).
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  setting_key: z.string().trim().min(3).max(120),
  value: z.unknown().refine((v) => v !== undefined, "value is required"),
  reason,
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_system_settings", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_set_system_setting", { p_setting_key: p.body.setting_key, p_value: p.body.value, p_reason: p.body.reason }, p.corr, 200);
}
