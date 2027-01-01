// GET /api/v1/wf5/sites: sites (PG-ADM-SITES read).
// POST {code, name, timezone?, reason}: create or update a site by code (SUPER_ADMIN).
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  code: z.string().trim().min(1).max(30),
  name: z.string().trim().min(1).max(120),
  timezone: z.string().trim().max(60).optional(),
  reason,
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_sites", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return writeRpc(p.client, "wf_upsert_site", {
    p_code: p.body.code, p_name: p.body.name, p_timezone: p.body.timezone ?? "UTC", p_reason: p.body.reason,
  }, p.corr, 200);
}
