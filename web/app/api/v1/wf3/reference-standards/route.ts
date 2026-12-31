import { z } from "zod";
import { prepare, prepareRead, text, quantity } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({ code: text(40), name: text(200), potency: quantity.nullable().optional() }).strict();

// GET /api/v1/wf3/reference-standards: catalog with lot count and ledger balance (wf_list_reference_standards).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_reference_standards", {}, p.corr);
}

// POST /api/v1/wf3/reference-standards: create (wf_create_reference_standard). INVENTORY_OFFICER or QA_OFFICER.
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_reference_standard", {
    p_code: p.body.code, p_name: p.body.name, p_potency: p.body.potency ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
