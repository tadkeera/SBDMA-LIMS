// GET /api/v1/wf5/workflows: workflow definitions and instance counts (PG-ADM-WORKFLOW, read).
import { prepareRead } from "@/lib/server/api";
import { readRpc } from "@/lib/server/wf5";

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_workflow_definitions", {}, p.corr);
}
