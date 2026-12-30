// POST /api/v1/samples/{id}/status: accession decisions (AT-02). Rejections and holds notify QA.
import { z } from "zod";
import { callRpc, optText, prepare, sampleTarget, version } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };
// Rejection and hold need a reason of at least 10 characters (PG-SMP-REJECT, AT-02, AT-32).
const body = z
  .object({ expected_version: version, to: sampleTarget, reason: optText(500) })
  .superRefine((b, ctx) => {
    if ((b.to === "Rejected" || b.to === "On_Hold") && (b.reason?.length ?? 0) < 10) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "at least 10 characters required for rejection or hold" });
    }
  });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  return callRpc(p.client, "wf_set_sample_status", {
    p_sample_id: id, p_expected_version: p.body.expected_version, p_to: p.body.to,
    p_reason: p.body.reason, p_correlation: p.corr,
  }, p.corr);
}
