import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/ai/insights (station 6B, DEC-105). Calls wf6_ai_insights with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_ai_insights", { args: {} });
}
