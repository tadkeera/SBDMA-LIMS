import { z } from "zod";
import { prepareRead, uuid } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

// GET /api/v1/wf3/oos?sample_id=<uuid>: OOS cases in the caller's scope (wf_list_oos_cases; ANALYST scope applies).
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const raw = new URL(req.url).searchParams.get("sample_id");
  const parsed = raw === null ? { success: true as const, data: null } : uuid.safeParse(raw);
  if (!parsed.success) return Response.json({ ok: false, error: { code: "VALIDATION", message: "sample_id: must be a UUID" }, correlation_id: p.corr }, { status: 422 });
  return wf3Call(p.client, "wf_list_oos_cases", { p_sample_id: parsed.data }, p.corr);
}
