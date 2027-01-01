// GET /api/v1/wf5/role-matrix: role x permission matrix (SUPER_ADMIN, AUDITOR, QA_OFFICER).
// POST {role_code, permission_code, grant, reason}: grant or revoke one mapping (SUPER_ADMIN only, DEC-58 in the database).
import { z } from "zod";
import { prepare, prepareRead } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  role_code: z.string().trim().min(2).max(40).regex(/^[A-Z_]+$/, "upper-case code"),
  permission_code: z.string().trim().min(3).max(80).regex(/^[a-z0-9_.:-]+$/i, "code"),
  grant: z.boolean(),
  reason,
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_role_matrix", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const b = p.body;
  return writeRpc(p.client, "wf_set_role_permission", {
    p_role_code: b.role_code, p_permission_code: b.permission_code, p_grant: b.grant, p_reason: b.reason,
  }, p.corr, 200);
}
