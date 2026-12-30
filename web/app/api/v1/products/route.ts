// GET /api/v1/products (list, BR-15 projection) and POST /api/v1/products (create, PG-PRD-DETAIL / PG-PRD-CATALOG).
import { z } from "zod";
import { callRpc, fromDbError, ok, optText, prepare, prepareRead, text, uuid } from "@/lib/server/api";
import { blindRecord } from "@/lib/server/blinding";

const body = z.object({
  code: text(40),
  name: text(200),
  dosage_form: optText(40),
  strength: optText(60),
  manufacturer_id: uuid.nullable().optional(),
});

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("products")
    .select("id, code, name, dosage_form, strength, manufacturer_id, version").order("code");
  if (error) return fromDbError(error, p.corr);
  // BR-15: the analyst view never carries manufacturer_id. The projection is applied on the server, not in the UI.
  return ok((data ?? []).map((r) => blindRecord(r, [...p.caller.roles])), p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_product", {
    p_code: p.body.code, p_name: p.body.name, p_dosage_form: p.body.dosage_form, p_strength: p.body.strength,
    p_manufacturer_id: p.body.manufacturer_id ?? null, p_correlation: p.corr,
  }, p.corr, 201);
}
