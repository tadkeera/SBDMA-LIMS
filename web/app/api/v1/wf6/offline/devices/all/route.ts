import { wf6Read } from "@/lib/server/wf6";

// GET /api/v1/wf6/offline/devices/all (station 6D-FIX, DEC-109, GAP-6C2-03). Calls wf6_off_list_all_devices: all registered
// devices for SUPER_ADMIN, QA_OFFICER, AUDITOR (through wf_list_sync_devices). Other roles get 403.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_all_devices", { args: {} });
}
