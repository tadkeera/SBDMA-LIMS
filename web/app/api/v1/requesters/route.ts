// POST /api/v1/requesters: register a requester or importer (PG-PRD-IMPORT, M03). Role: RECEPTION_OFFICER.
// Duplicate code: 409 DUPLICATE_CODE. Requesters are never deleted (DEC-09).
import { z } from "zod";
import { callGate, callRpc, prepare, prepareRead, text } from "@/lib/server/api";

const body = z.object({
  code: text(40),
  name: text(200),
  contact: text(300).nullable().optional(),
});

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callGate(p.client, "wf_upsert_requester", {
    p_requester_id: null, p_expected_version: null, p_code: p.body.code, p_name: p.body.name,
    p_contact: p.body.contact ?? null, p_active: true, p_correlation: p.corr,
  }, p.corr, 201);
}

// GET: read list through the role-checked RPC wf_list_requesters (DEC-67). ANALYST is refused by the database (403).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_list_requesters", {}, p.corr);
}
