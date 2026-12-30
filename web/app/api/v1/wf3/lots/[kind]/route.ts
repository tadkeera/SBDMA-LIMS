import { prepareRead } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";
import { lotKind } from "@/lib/server/wf3-kind";

type Ctx = { params: Promise<{ kind: string }> };

// GET /api/v1/wf3/lots/{reagent|standard}: lot list with the balance derived from the ledger (wf_list_lots).
export async function GET(req: Request, ctx: Ctx) {
  const { kind } = await ctx.params;
  const k = lotKind(kind);
  const p = await prepareRead(req);
  if (p.early) return p.early;
  if (!k) return Response.json({ ok: false, error: { code: "KIND_INVALID", message: "kind must be reagent or standard" }, correlation_id: p.corr }, { status: 422 });
  return wf3Call(p.client, "wf_list_lots", { p_kind: k }, p.corr);
}
