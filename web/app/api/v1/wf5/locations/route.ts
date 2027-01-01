// GET /api/v1/wf5/locations: locations (PG-ADM-SITES read).
// POST {site_id, code, type?, conditions?, reason}: create or update a location by code within a site (SUPER_ADMIN).
import { z } from "zod";
import { prepare, prepareRead, uuid } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  site_id: uuid,
  code: z.string().trim().min(1).max(30),
  type: z.string().trim().max(60).optional(),
  conditions: z.string().trim().max(200).optional(),
  reason,
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_locations", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const b = p.body;
  return writeRpc(p.client, "wf_upsert_location", {
    p_site_id: b.site_id, p_code: b.code, p_type: b.type ?? "", p_conditions: b.conditions ?? "", p_reason: b.reason,
  }, p.corr, 200);
}
