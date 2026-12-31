import { prepareRead, ok, fromDbError } from "@/lib/server/api";

// GET /api/v1/units: reference units for the limit forms (DEC-75: units_of_measure is an accepted read-only reference table, F8).
// Read with the caller's own session through the API. The browser never queries the table directly.
export async function GET(req: Request) {
  const p = await prepareRead(req);
  if (p.early) return p.early;
  const { data, error } = await p.client.from("units_of_measure").select("id,code,name").order("code");
  if (error) return fromDbError(error, p.corr);
  return ok(data ?? [], p.corr);
}
