import { limitOf, wf6Read, wf6Write } from "@/lib/server/wf6";
import { schemas } from "@/lib/domain/wave6";

// GET /api/v1/wf6/offline/queue (station 6B, DEC-105). Calls wf6_off_list_queue with the caller's session. Refusals return 403/409/422.
export async function GET(req: Request) {
  return wf6Read(req, "wf6_off_list_queue", { query: schemas.offQueueQuery, args: (q) => ({ p_device_id: q.device_id ?? null, p_status: q.status ?? null, p_limit: limitOf(q) }) });
}

// POST /api/v1/wf6/offline/queue (station 6B, DEC-105). Calls wf6_off_enqueue with the caller's session. Refusals return 403/409/422.
export async function POST(req: Request) {
  return wf6Write(req, "wf6_off_enqueue", { body: schemas.offEnqueue, args: (b) => ({ p_device_id: b.device_id, p_entity_type: b.entity_type, p_entity_id: b.entity_id, p_operation: b.operation, p_payload_ref: b.payload_ref, p_idempotency_key: b.idempotency_key, p_client_version: b.client_version, p_offline: b.offline }), status: 201 });
}
