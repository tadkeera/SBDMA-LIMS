// POST /api/v1/evidence (multipart: kind, title, file). Wave 2 evidence (M05 SOP, M07 calibration certificate, M13 training record).
// The role for the kind is checked first (so a refused role never leaves an object behind), then the file is hashed on the server (SHA-256),
// uploaded with the caller's own session (the storage policy checks the folder and role, migration 0021), and registered with
// wf_register_evidence (which checks the role again and the object's existence).
// Known gap (as Wave 1): if registration fails after the upload, the object stays in the bucket. Admin reconciliation is in the Wave 5 backlog.
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { callerFor, clientFor, fail, fromDbError, ok, text } from "@/lib/server/api";
import { correlationIdFor } from "@/lib/server/audit";
import { EVIDENCE_KINDS, EVIDENCE_MAX_BYTES, EVIDENCE_TYPES, type EvidenceKind } from "@/lib/domain/wave2";

const KINDS = Object.keys(EVIDENCE_KINDS) as [EvidenceKind, ...EvidenceKind[]];
const fields = z.object({ kind: z.enum(KINDS), title: text(200) });

export async function POST(req: Request) {
  const corr = correlationIdFor(req);
  const client = await clientFor(req);
  const caller = await callerFor(req, client);
  if (!caller) return fail(401, "UNAUTHENTICATED", "Sign in required.", corr);

  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "BAD_FORM", "Body must be multipart form data.", corr); }
  const parsed = fields.safeParse({ kind: form.get("kind"), title: form.get("title") });
  if (!parsed.success) {
    return fail(422, "VALIDATION", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), corr);
  }
  const { kind, title } = parsed.data;
  const spec = EVIDENCE_KINDS[kind];
  if (!caller.roles.has(spec.role)) {
    return fail(403, "FORBIDDEN_ROLE", `Only ${spec.role} may upload this evidence kind.`, corr);
  }

  const file = form.get("file");
  if (!(file instanceof File)) return fail(422, "VALIDATION", "file: required", corr);
  if (file.size === 0 || file.size > EVIDENCE_MAX_BYTES) return fail(422, "VALIDATION", "file: between 1 byte and 10 MB", corr);
  if (!EVIDENCE_TYPES[file.type]) return fail(422, "VALIDATION", "file: PDF, PNG or JPEG only", corr);

  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "evidence";
  const key = `evidence/${spec.folder}/${randomUUID()}-${safeName}`;

  const up = await client.storage.from("sbdma-files").upload(key, bytes, { contentType: file.type, upsert: false });
  if (up.error) {
    const denied = /row-level|not allowed|unauthorized|403/i.test(up.error.message);
    return denied ? fail(403, "FORBIDDEN", "Upload not allowed for this role.", corr)
                  : fail(500, "UPLOAD_FAILED", "The file could not be stored.", corr);
  }

  const { data, error } = await client.rpc("wf_register_evidence", {
    p_kind: kind, p_title: title, p_storage_key: key, p_content_hash: hash, p_correlation: corr,
  });
  if (error) {
    console.error(JSON.stringify({ event: "evidence_register_failed", storage_key: key, content_hash: hash, correlation_id: corr, error: error.message ?? error.code ?? "unknown" }));
    return fromDbError(error, corr);
  }
  return ok({ document_id: data, kind, storage_key: key, content_hash: hash }, corr, 201);
}
