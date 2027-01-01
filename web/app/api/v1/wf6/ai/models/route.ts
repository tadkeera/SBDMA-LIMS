import { limitOf, wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/ai/models (station 6B, DEC-105). Calls wf6_ai_list_models with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_list_models", { query: schemas.limitQuery, args: (q) => ({ p_limit: limitOf(q) }) });
}

// POST /api/v1/wf6/ai/models (station 6B, DEC-105). Calls wf6_ai_register_model with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_ai_register_model", { body: schemas.aiModelCreate, args: (b) => ({ p_provider: b.provider, p_model_name: b.model_name, p_deployment_type: b.deployment_type, p_version_label: b.version_label, p_data_policy_ref: b.data_policy_ref }), status: 201 });
}
