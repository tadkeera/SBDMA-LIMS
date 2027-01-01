// POST /api/v1/wf6/ai/output-requests {action} (station 6B, DEC-105). Asks whether an AI output may be used.
// Only advisory actions (SEARCH, SUMMARY, INSIGHT, PDF_EXTRACT) return ALLOWED. Any other action, such as APPROVE,
// SIGN, ISSUE_COA or CLOSE_OOS, is refused with 403 (AI_OUTPUT_BLOCKED). wf6_ai_output_gate writes the ai_policy_events row.
import { z } from "zod";
import { prepare } from "@/lib/server/api";
import { wf6Rpc } from "@/lib/server/wf6";

const body = z.object({ action: z.string().trim().min(1, "required").max(40) }).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf6Rpc(p.client, "wf6_ai_output_gate", { p_action: p.body.action }, p.corr, 200);
}
