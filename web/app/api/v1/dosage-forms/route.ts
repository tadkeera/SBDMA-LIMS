// GET /api/v1/dosage-forms (list, through an RPC: no SELECT grant on the table) and POST (create, PG-PRD-FORMS; QA_OFFICER or DEPT_MANAGER).
import { z } from "zod";
import { callRpc, fromDbError, ok, prepare, prepareRead, text } from "@/lib/server/api";

const body = z.object({ code: text(20), name_ar: text(120), name_en: text(120) });

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.rpc("wf_list_dosage_forms");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_dosage_form", {
    p_code: p.body.code, p_name_ar: p.body.name_ar, p_name_en: p.body.name_en, p_correlation: p.corr,
  }, p.corr, 201);
}
