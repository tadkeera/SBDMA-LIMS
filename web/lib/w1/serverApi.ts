import { headers } from "next/headers";

export type ApiRead<T> = { ok: true; data: T } | { ok: false; status: number; code: string };

/**
 * Server-side read through this app's own GET /api/v1 route (owner rule: reads go through /api/v1/).
 * The caller's session cookie is forwarded, so the route's role checks and the database's RLS apply, not the page.
 */
export async function apiGet<T>(path: string): Promise<ApiRead<T>> {
  if (!path.startsWith("/api/v1/")) throw new Error("apiGet: only /api/v1 paths");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return { ok: false, status: 500, code: "NO_HOST" };
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https");
  try {
    const r = await fetch(`${proto}://${host}${path}`, { headers: { cookie: h.get("cookie") ?? "" }, cache: "no-store" });
    const json = await r.json().catch(() => null);
    if (r.ok && json?.ok) return { ok: true, data: json.data as T };
    return { ok: false, status: r.status, code: json?.error?.code ?? "ERROR" };
  } catch {
    return { ok: false, status: 503, code: "UNREACHABLE" };
  }
}

/** Array result or an empty array on error (the page shows the error state separately). */
export function rowsOf<T>(r: ApiRead<T[]>): T[] {
  return r.ok ? r.data : [];
}

/** Adapter: an /api/v1 read in the same {data, error} shape the old direct table queries returned (3C-2, GAP-3A-DIRECT-SELECT). */
export function asQuery<T>(r: ApiRead<T>): { data: T | null; error: { code: string } | null } {
  return r.ok ? { data: r.data, error: null } : { data: null, error: { code: r.code } };
}
