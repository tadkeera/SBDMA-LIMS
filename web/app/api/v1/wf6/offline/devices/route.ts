import { wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/offline/devices (station 6B, DEC-105). Calls wf6_off_list_my_devices with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_my_devices", { args: {} });
}

// POST /api/v1/wf6/offline/devices (station 6B, DEC-105). Calls wf6_off_register_device with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_off_register_device", { body: schemas.offDeviceRegister, args: (b) => ({ p_device_fingerprint: b.device_fingerprint }), status: 201 });
}
