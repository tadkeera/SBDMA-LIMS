import { fromDbError, ok, prepareRead } from "@/lib/server/api";

// GET /api/v1/wf3/stability/sites: sites for the chamber form (Station 3C-5). Read through the caller's own RLS client; no grant added.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("sites").select("id, code, name").order("code");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
