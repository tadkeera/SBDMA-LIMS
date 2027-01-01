// POST /api/v1/wf5/audit/export {reason}: audit-trail CSV (PG-RPT-AUDIT, GAP-W5-EXPORT-FILE, DEC-95 §1.6).
// Order: read the rows as the caller (RBAC in wf_list_audit_events), record the export job (wf_request_export, AUDITOR allowed
// for this screen only), then return the CSV. Any refusal returns an error and no file. Filename carries PROVISIONAL.
import { z } from "zod";
import { fromDbError, ok, prepare } from "@/lib/server/api";
import { csvDocument, reason } from "@/lib/server/wf5";

const body = z.object({ reason });

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const rows = await p.client.rpc("wf_list_audit_events", { p_limit: 1000, p_entity: null });
  if (rows.error) return fromDbError(rows.error, p.corr);
  const data = (rows.data ?? []) as Record<string, unknown>[];
  const job = await p.client.rpc("wf_request_export", {
    p_export_kind: "CSV_REPORT", p_source_screen: "PG-RPT-AUDIT", p_row_count: data.length, p_reason: p.body.reason,
  });
  if (job.error) return fromDbError(job.error, p.corr);
  const generatedAt = new Date().toISOString();
  return new Response(csvDocument("audit-events", data, generatedAt), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="audit-events-PROVISIONAL.csv"',
      "cache-control": "no-store",
      "x-correlation-id": p.corr,
      "x-export-job-id": String(job.data),
    },
  });
}
