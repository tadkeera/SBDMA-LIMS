// GET /api/v1/wf4/coa/{id}/pdf: CoA as application/pdf, built on the server (AT-11, GAP-W4-COA-PDF).
// Optional ?token= embeds the verification QR with that key. The key is checked against the certificate first.
// The key is only available from the issue response, so a copy without ?token= carries a QR to /coa/verify only.
import { fail, prepareRead } from "@/lib/server/api";
import { serviceClient, wf4Error } from "@/lib/server/wf4";
import { buildCoaPdf, type CoaDoc } from "@/lib/server/coa-pdf";

type Ctx = { params: Promise<{ id: string }> };
const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (token !== null && !TOKEN_RE.test(token)) return fail(422, "VALIDATION", "token: invalid format", p.corr);

  const { data, error } = await p.client.rpc("wf_get_coa_document", { p_certificate_id: id });
  if (error) return wf4Error(error, p.corr);
  const doc = data as CoaDoc & { certificate_id: string; version_id: string; provisional: boolean };

  let verifyUrl = `${url.origin}/coa/verify`;
  if (token) {
    let check: Record<string, unknown> | null = null;
    try {
      const { data: v } = await serviceClient().rpc("wf_verify_coa_certificate", { p_token: token });
      check = (v ?? null) as Record<string, unknown> | null;
    } catch {
      return fail(503, "UNAVAILABLE", "Verification is temporarily unavailable.", p.corr);
    }
    if (!check || check.certificate_no !== doc.certificate_no || check.version_no !== doc.version_no) {
      return fail(422, "TOKEN_MISMATCH", "The verification key does not belong to this certificate version.", p.corr);
    }
    verifyUrl += `?token=${encodeURIComponent(token)}`;
  }
  const bytes = await buildCoaPdf({
    certificate_no: doc.certificate_no, certificate_status: doc.certificate_status, sample_no: doc.sample_no,
    version_no: doc.version_no, issued_at: String(doc.issued_at), revoked_at: doc.revoked_at ? String(doc.revoked_at) : null,
    content_hash: doc.content_hash,
  }, verifyUrl);
  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${doc.certificate_no}-v${doc.version_no}.pdf"`,
      "cache-control": "no-store",
      "x-correlation-id": p.corr,
      "x-content-sha256": doc.content_hash,
    },
  });
}
