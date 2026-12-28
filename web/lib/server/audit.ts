// Audit helpers (BR-12, NFR-07). The audit row itself is written inside the same database transaction as the
// change (see wf_audit in 0015), so a change and its audit cannot be separated. This module only creates the
// correlation id that the RPCs store in audit_events.reason (the table has no correlation column; DEC-14 forbids changing it).
import { randomUUID } from "node:crypto";

export function newCorrelationId(): string {
  return randomUUID();
}
