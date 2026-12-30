// GET /api/v1/manufacturers (list; ANALYST refused by the database, BR-15) and POST (create, PG-PRD-MANUF).
import { z } from "zod";
import { callRpc, callerFor, clientFor, fail, fromDbError, ok, optText, prepare, text } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";
import { COUNTRY_CODE_RE } from "@/lib/domain/wave2";

const body = z.object({
  name: text(200),
  country_code: z.string().trim().transform((v) => v.toUpperCase()).refine((v) => COUNTRY_CODE_RE.test(v), "must be a 2-letter ISO country code").optional().nullable(),
  address: optText(300),
});

export async function GET(req: Request) {
  const corr = correlationIdFor(req);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);
  const { data, error } = await client.rpc("wf_list_manufacturers");
  if (error) return fromDbError(error, corr);
  return ok(data, corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_create_manufacturer", {
    p_name: p.body.name, p_country_code: p.body.country_code ?? null, p_address: p.body.address, p_correlation: p.corr,
  }, p.corr, 201);
}
