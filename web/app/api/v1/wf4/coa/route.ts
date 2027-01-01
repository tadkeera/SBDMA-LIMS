// GET /api/v1/wf4/coa: CoA certificates (M12). Metadata and hash prefixes only. Optional ?sample_id=.
// POST /api/v1/wf4/coa: issue a CoA for an approved sample (AT-11). The verification key is returned ONCE here (DEC-85).
import { z } from "zod";
import { prepare, prepareRead, uuid } from "@/lib/server/api";
import { wf4Call } from "@/lib/server/wf4";
import { withReauth } from "@/lib/server/wf4-reauth";

const query = z.object({ sample_id: uuid.optional() });
const body = z.object({ sample_id: uuid, password: z.string().min(1).max(200).optional() }).strict();

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return Response.json({ ok: false, error: { code: "VALIDATION", message: "sample_id: must be a UUID" }, correlation_id: p.corr }, { status: 422, headers: { "x-correlation-id": p.corr } });
  return wf4Call(p.client, "wf_list_coa_certificates", { p_sample_id: parsed.data.sample_id ?? null }, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const re = await withReauth(req, p.client, p.body.password, p.corr);
  if ("res" in re) return re.res;
  return wf4Call(p.client, "wf_issue_coa_certificate", { p_sample_id: p.body.sample_id, p_reauth_at: re.at, p_correlation: p.corr }, p.corr, 201);
}
