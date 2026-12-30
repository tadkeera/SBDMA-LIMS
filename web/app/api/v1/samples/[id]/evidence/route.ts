// GET  /api/v1/samples/{id}/evidence: the evidence list, read through wf_list_sample_evidence (migration 0026; scope applied in SQL).
// POST /api/v1/samples/{id}/evidence (multipart: file, title, expected_version).
// The server computes SHA-256 over the bytes, uploads to the private bucket under evidence/{sample}/ using the caller's
// own session (storage policy checks the role), then registers the hash with wf_attach_evidence (DEC-65).
// Known gap: if the registration fails after the upload, the object is left in the bucket (no delete policy).
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { callerFor, clientFor, fail, fromDbError, ok, text, UUID_RE } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };
const fields = z.object({ expected_version: z.coerce.number().int().min(1), title: text(200) });

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const corr = correlationIdFor(req);
  if (!UUID_RE.test(id)) return fail(422, "VALIDATION", "id: must be a UUID", corr);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);
  // No pre-check here: the storage policy refuses the upload for roles outside the gate, and wf_attach_evidence
  // checks the same role list again (wf_require_role RECEPTION_OFFICER, QA_OFFICER).

  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "BAD_FORM", "Body must be multipart form data.", corr); }
  const parsed = fields.safeParse({ expected_version: form.get("expected_version"), title: form.get("title") });
  if (!parsed.success) {
    return fail(422, "VALIDATION", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), corr);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail(422, "VALIDATION", "file: required", corr);
  if (file.size === 0 || file.size > MAX_BYTES) return fail(422, "VALIDATION", "file: between 1 byte and 10 MB", corr);
  if (!ALLOWED[file.type]) return fail(422, "VALIDATION", "file: PDF, PNG or JPEG only", corr);

  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "evidence";
  const key = `evidence/${id}/${randomUUID()}-${safeName}`;

  const up = await client.storage.from("sbdma-files").upload(key, bytes, { contentType: file.type, upsert: false });
  if (up.error) {
    const denied = /row-level|not allowed|unauthorized|403/i.test(up.error.message);
    return denied
      ? fail(403, "FORBIDDEN", "Upload not allowed for this role.", corr)
      : fail(500, "UPLOAD_FAILED", "The file could not be stored.", corr);
  }

  const { data, error } = await client.rpc("wf_attach_evidence", {
    p_sample_id: id, p_expected_version: parsed.data.expected_version, p_title: parsed.data.title,
    p_storage_key: key, p_content_hash: hash, p_correlation: corr,
  });
  if (error) {
    // The object is already in the bucket and the registration failed. Log what an admin needs to reconcile it (Wave 5 backlog).
    console.error(JSON.stringify({ event: "evidence_register_failed", storage_key: key, content_hash: hash, correlation_id: corr, error: error.message ?? error.code ?? "unknown" }));
    return fromDbError(error, corr);
  }
  return ok(data, corr, 201);
}

// GET: no table grant is used. The function applies the view permission and the analyst scope, and returns metadata only
// (no storage_key).
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const corr = correlationIdFor(req);
  if (!UUID_RE.test(id)) return fail(422, "VALIDATION", "id: must be a UUID", corr);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);
  const { data, error } = await client.rpc("wf_list_sample_evidence", { p_sample_id: id });
  if (error) return fromDbError(error, corr);
  return ok(data ?? [], corr);
}
