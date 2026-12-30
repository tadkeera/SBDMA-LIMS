// GET /api/v1/training-records: M13 training records (PG-TRN-MATRIX, PG-TRN-EXPIRY). Read through RPC wf_list_training_records (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { callGate, fromDbError, ok, optText, prepare, prepareRead, text, uuid, isoDate, isoDateTime } from "@/lib/server/api";
import { z } from "zod";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_training_records");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

const recordBody = z.object({
  user_id: uuid,
  course_id: uuid,
  completed_at: isoDateTime,
  expires_at: isoDateTime.nullable().optional(),
  evidence_document_id: uuid.nullable().optional(),
});

// POST: record a completed course (TRAINING_COORDINATOR; the course must be active; the evidence type is checked by the database).
export async function POST(req: Request) {
  const p = await prepare(req, recordBody);
  if (p.early) return p.early;
  return callGate(p.client, "wf_record_training", {
    p_user_id: p.body.user_id, p_course_id: p.body.course_id, p_completed_at: p.body.completed_at,
    p_expires_at: p.body.expires_at ?? null, p_evidence_document_id: p.body.evidence_document_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
