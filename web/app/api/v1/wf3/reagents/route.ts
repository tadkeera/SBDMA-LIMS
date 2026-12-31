import { z } from "zod";
import { prepare, prepareRead, text } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({ code: text(40), name: text(200) }).strict();

// GET /api/v1/wf3/reagents: catalog with lot count and ledger balance (wf_list_reagents).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_reagents", {}, p.corr);
}

// POST /api/v1/wf3/reagents: create a catalog item (wf_create_reagent). INVENTORY_OFFICER only.
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_create_reagent", { p_code: p.body.code, p_name: p.body.name, p_correlation: p.corr }, p.corr, 201);
}
