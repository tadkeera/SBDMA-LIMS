// Wave 5 station 5B route helpers (DEC-95). Every call is a wf_* RPC made with the caller's own session (DEC-67, DEC-94).
// This file never uses the service role. Authorisation, locks and reasons are enforced by the database.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { fail, fromDbError, ok } from "@/lib/server/api";

export const reason = z.string().trim().min(5, "must be at least 5 characters").max(300);

/** Reads an integer query parameter with bounds. Returns the default when absent. */
export function intParam(req: Request, name: string, def: number, min: number, max: number): number | null {
  const raw = new URL(req.url).searchParams.get(name);
  if (raw === null) return def;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

export function badQuery(name: string, corr: string): Response {
  return fail(422, "VALIDATION", `${name}: out of range or not a number`, corr);
}

/** Read-style RPC: returns the RPC data as-is. */
export async function readRpc(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return fromDbError(error, corr);
  return ok(data, corr);
}

/** Write-style RPC: a database error maps to 403/404/409/422 (errors.ts). Success returns 201 by default. */
export async function writeRpc(client: SupabaseClient, fn: string, args: Record<string, unknown>, corr: string, status = 201): Promise<Response> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return fromDbError(error, corr);
  return ok(data ?? null, corr, status);
}

// ---------------------------------------------------------------------------
// CSV (RFC 4180) with the STD-21 header and PROVISIONAL tag (DEC-36). Same layout as the Wave 4 report CSV.
// ---------------------------------------------------------------------------
function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvDocument(title: string, rows: Record<string, unknown>[], generatedAt: string): string {
  const cols: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
  const head = [
    `# STD-21 Reports and statistics | report: ${title} | PROVISIONAL (DEC-36): wording and formulas pending owner approval`,
    `# generated_at: ${generatedAt} | source: wf_* (role-scoped) | provisional: true`,
  ];
  const body = [cols.map(cell).join(",")];
  for (const r of rows) body.push(cols.map((c) => cell(r[c])).join(","));
  return head.concat(body).join("\r\n") + "\r\n";
}

// Dry-run import targets (5B). Only these may be recorded. The regulated list is refused before the database is called.
export const IMPORT_TARGETS = ["departments", "sites", "locations", "products", "manufacturers", "dosage_forms", "reagents", "instruments"] as const;
export const REGULATED_TARGETS = ["samples", "test_results", "certificates", "electronic_signatures", "audit_events", "custody_events", "ai_policy_events"];
