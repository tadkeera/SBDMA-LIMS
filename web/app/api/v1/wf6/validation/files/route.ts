import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/validation/files (station 6D-FIX, DEC-109, GAP-6C3-17). Calls wf6_val_file_list with the caller's session.
// Validation-scoped list of documents for PG-VAL-EVIDENCE (the wf5 document list guard is not widened). Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_val_file_list", { args: {} });
}
