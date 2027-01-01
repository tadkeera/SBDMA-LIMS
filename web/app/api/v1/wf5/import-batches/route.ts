// GET /api/v1/wf5/import-batches: import batches (PG-ADM-IMPORT read).
// POST {batch_code, target_entity, content_hash, total_rows, valid_rows, error_rows, reason}: record a DRY RUN only.
// Regulated entities are refused here (REGULATED_ENTITY_BLOCKED) and again by ck_import_blocks_regulated_records in the database.
import { z } from "zod";
import { fail, prepare, prepareRead } from "@/lib/server/api";
import { IMPORT_TARGETS, REGULATED_TARGETS, reason, readRpc, writeRpc } from "@/lib/server/wf5";

const body = z.object({
  batch_code: z.string().trim().min(1).max(60),
  target_entity: z.string().trim().min(1).max(60),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/, "sha256 hex expected"),
  total_rows: z.number().int().min(0).max(100000),
  valid_rows: z.number().int().min(0).max(100000),
  error_rows: z.number().int().min(0).max(100000),
  reason,
}).refine((b) => b.valid_rows + b.error_rows <= b.total_rows, "valid_rows + error_rows must not exceed total_rows");

export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  return readRpc(p.client, "wf_list_import_batches", {}, p.corr);
}

export async function POST(req: Request) {
  const p = await prepare(req, body);
  if (p.early) return p.early;
  const b = p.body;
  const target = b.target_entity.toLowerCase();
  if (REGULATED_TARGETS.includes(target)) return fail(422, "REGULATED_ENTITY_BLOCKED", `${target} cannot be imported (regulated record).`, p.corr);
  if (!(IMPORT_TARGETS as readonly string[]).includes(target)) return fail(422, "VALIDATION", "target_entity: not in the 5B dry-run allow-list", p.corr);
  return writeRpc(p.client, "wf_record_import_batch", {
    p_batch_code: b.batch_code, p_target_entity: target, p_content_hash: b.content_hash, p_total_rows: b.total_rows,
    p_valid_rows: b.valid_rows, p_error_rows: b.error_rows, p_reason: b.reason,
  }, p.corr, 201);
}
