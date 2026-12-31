// POST /api/v1/wf3/raw: register raw-data METADATA and SHA-256 for an assigned run (PG-LES-RAW).
// Bytes are NOT uploaded here (GAP-3C3-RAW-BYTES). wf_attach_raw_data validates the hash and key.
import { z } from "zod";
import { prepare, text, uuid } from "@/lib/server/api";
import { wf3Call } from "@/lib/server/wf3";

const body = z.object({
  run_id: uuid,
  title: text(200),
  storage_key: text(300),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 hex digest"),
}).strict();

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  return wf3Call(p.client, "wf_attach_raw_data", {
    p_run_id: p.body.run_id,
    p_title: p.body.title,
    p_storage_key: p.body.storage_key,
    p_content_hash: p.body.content_hash,
    p_correlation: p.corr,
  }, p.corr, 201);
}
