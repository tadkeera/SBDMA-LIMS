// Small helpers for dashboard aggregation (server side, RLS applies to every read).
export function countBy<T extends Record<string, unknown>>(rows: T[], key: keyof T): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = String(r[key] ?? "—");
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export const STALE_MS = 24 * 60 * 60 * 1000; // a snapshot older than 24 h is flagged (AT-23)

export function isStale(iso: string | null | undefined, now = Date.now()): boolean {
  if (!iso) return true;
  const t = Date.parse(iso);
  return Number.isNaN(t) || now - t > STALE_MS;
}
