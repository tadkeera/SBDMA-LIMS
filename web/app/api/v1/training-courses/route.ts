// GET /api/v1/training-courses: M13 course list (PG-TRN-COURSES). Read through RPC wf_list_training_courses (role-checked in the database; ANALYST sees own rows where the screen allows it).
import { callGate, fromDbError, ok, optText, prepare, prepareRead, text, uuid, isoDate, isoDateTime } from "@/lib/server/api";
import { z } from "zod";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_training_courses");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

const courseBody = z.object({
  code: text(40),
  title: text(200),
  description: optText(2000).nullable().optional(),
});

// POST: create a course (TRAINING_COORDINATOR or QA_OFFICER, enforced by wf_create_training_course). Duplicate code: 409 DUPLICATE_COURSE.
export async function POST(req: Request) {
  const p = await prepare(req, courseBody);
  if (p.early) return p.early;
  return callGate(p.client, "wf_create_training_course", {
    p_code: p.body.code, p_title: p.body.title, p_description: p.body.description ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
