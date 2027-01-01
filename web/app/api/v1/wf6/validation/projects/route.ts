import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/validation/projects (station 6B, DEC-105). Calls wf6_val_project_list with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_project_list", { args: {} });
}

// POST /api/v1/wf6/validation/projects (station 6B, DEC-105). Calls wf6_val_project_save with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_val_project_save", { body: schemas.valProjectSave, args: (b) => ({ p_id: b.id ?? null, p_system_name: b.system_name, p_scope: b.scope, p_environment: b.environment, p_owner_id: b.owner_id, p_status: b.status }) });
}
