import { z } from "zod";
import { prepare, prepareRead, uuid, text } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";
import { lotKind } from "@/lib/server/wf3-kind";

const body = z.object({
  kind: z.enum(["reagent", "standard"]),
  item_id: uuid,
  title: text(200),
  version_label: text(40),
  content_hash: z.string().trim().regex(/^[0-9a-f]{64}$/, "must be a lowercase SHA-256 hex digest"),
}).strict();

// GET /api/v1/wf3/sds: SDS register (wf_list_sds). Metadata only.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_list_sds", {}, p.corr);
}

// POST /api/v1/wf3/sds: record an SDS version by SHA-256; the previous effective one is archived (wf_record_sds).
export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const k = lotKind(p.body.kind);
  if (!k) return Response.json({ ok: false, error: { code: "KIND_INVALID", message: "kind must be reagent or standard" }, correlation_id: p.corr }, { status: 422 });
  return wf3Call(p.client, "wf_record_sds", {
    p_kind: k, p_item_id: p.body.item_id, p_title: p.body.title, p_version_label: p.body.version_label, p_content_hash: p.body.content_hash, p_correlation: p.corr,
  }, p.corr, 201);
}
