import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/offline/cache-eligibility (station 6B, DEC-105). Calls wf6_off_cache_eligibility with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_cache_eligibility", { args: {} });
}
