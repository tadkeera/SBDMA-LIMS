// GET /api/v1/wf5/documents/{id}/versions: versions of one document.
// POST {version_label, storage_key, content_hash (sha-256 hex), reason}: create a version (QA_OFFICER and roles in the database).
import { z } from "zod";
import { prepare, prepareRead, text } from "@/lib/server/api";
import { reason, readRpc, writeRpc } from "@/lib/server/wf5";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({
  version_label: text(40),
  storage_key: text(300),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/, "sha256 hex expected"),
  reason,
});

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_document_versions", { p_document_id: id }, p.corr);
}

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepare(req, body, id);
  if (p.early) return p.early;
  const b = p.body;
  return writeRpc(p.client, "wf_create_document_version", {
    p_document_id: id, p_version_label: b.version_label, p_storage_key: b.storage_key, p_content_hash: b.content_hash, p_reason: b.reason,
  }, p.corr, 201);
}
