// GET /api/v1/wf5/departments: departments (PG-ADM-DEPTS read; QA_OFFICER, DEPT_MANAGER, AUDITOR, SUPER_ADMIN).
import { prepareRead } from "@/lib/server/api";
import { readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_departments", {}, p.corr);
}
