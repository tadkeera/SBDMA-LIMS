import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/offline/policies (station 6B, DEC-105). Calls wf6_off_list_policy with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_policy", { args: {} });
}

// POST /api/v1/wf6/offline/policies (station 6B, DEC-105). Calls wf6_off_set_policy_rule with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_off_set_policy_rule", { body: schemas.offPolicySet, args: (b) => ({ p_role_code: b.role_code, p_operation: b.operation, p_data_class: b.data_class, p_offline_mode: b.offline_mode, p_max_age: b.max_age, p_wipe_on_logout: b.wipe_on_logout }), status: 201 });
}
