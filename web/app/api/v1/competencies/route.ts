// GET /api/v1/competencies: M13 competency assessments (PG-TRN-COMPETENCY). Read through RPC wf_list_competencies (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { callGate, fromDbError, ok, optText, prepare, prepareRead, text, uuid, isoDate, isoDateTime } from "@/lib/server/api";
import { z } from "zod";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_competencies");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

const competencyBody = z.object({
  user_id: uuid,
  assessment_type: z.enum(["WRITTEN", "PRACTICAL", "OBSERVATION", "PROFICIENCY", "REQUALIFICATION"]),
  outcome: z.enum(["COMPETENT", "NEEDS_RETRAINING", "NOT_COMPETENT"]),
  valid_until: isoDate.nullable().optional(),
  training_record_id: uuid.nullable().optional(),
  evidence_document_id: uuid.nullable().optional(),
});

// POST: record a competency assessment. Self-assessment is refused by the database (403 SELF_ASSESSMENT). Roles: TRAINING_COORDINATOR, DEPT_MANAGER, QA_OFFICER.
export async function POST(req: Request) {
  const p = await prepare(req, competencyBody);
  if (p.early) return p.early;
  return callGate(p.client, "wf_record_competency", {
    p_user_id: p.body.user_id, p_assessment_type: p.body.assessment_type, p_outcome: p.body.outcome,
    p_valid_until: p.body.valid_until ?? null, p_training_record_id: p.body.training_record_id ?? null,
    p_evidence_document_id: p.body.evidence_document_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
