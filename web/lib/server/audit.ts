// Correlation ids (NFR-07). The RPCs store this id in audit_events.correlation_id (migration 0016), in the same
// transaction as the change. The id comes from the client's x-correlation-id header when it is a UUID, otherwise it is new.
import { randomUUID } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function correlationIdFor(req: Request): string {
  const h = req.headers.get("x-correlation-id");
  return h && UUID_RE.test(h) ? h.toLowerCase() : randomUUID();
}
