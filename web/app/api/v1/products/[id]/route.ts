// GET /api/v1/products/{id}: product detail. manufacturer_id is removed for ANALYST (BR-15, server-side projection).
import { fail, fromDbError, ok, prepareRead } from "@/lib/server/api";
import { blindRecord } from "@/lib/server/blinding";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = await prepareRead(req, id);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("products")
    .select("id, code, name, dosage_form, strength, manufacturer_id, version").eq("id", id).maybeSingle();
  if (error) return fromDbError(error, p.corr);
  if (!data) return fail(404, "NOT_FOUND", "Product not found.", p.corr);
  return ok(blindRecord(data, [...p.caller.roles]), p.corr);
}
