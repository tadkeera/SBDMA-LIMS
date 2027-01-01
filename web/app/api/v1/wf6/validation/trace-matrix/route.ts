import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/validation/trace-matrix (station 6B, DEC-105). Calls wf6_val_trace_matrix with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_trace_matrix", { args: {} });
}
