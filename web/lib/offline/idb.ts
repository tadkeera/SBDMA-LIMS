// Station 6C-2 local store (owner file 39, M20). IndexedDB only, in this browser.
// Stores: local drafts and a policy snapshot of the cache eligibility rows. Nothing else.
// Never stored here: session tokens, passwords, keys, secrets, or structured records (approved or signed data).
// The six operations in OFFLINE_BLOCKED_OPERATIONS are refused on every save, online or offline (ADR-006, AT-24).
// Client-side checks are a first line only; the server gate (wf6_offline_operation_gate) is the enforcement point.
import { OFFLINE_BLOCKED_OPERATIONS } from "@/lib/domain/wave6";

const DB_NAME = "sbdma-offline";
const DB_VERSION = 1;
const MAX_DRAFTS = 50;
const SECRET_LIKE = /(token|secret|password|passwd|cookie|session|bearer|api[_-]?key)/i;

/** Operations a local draft may use. Only RECORD_NOTE has an offline policy rule in the live DB (GAP-6C2-06). */
export const DRAFT_OPERATIONS = ["RECORD_NOTE"] as const;

export type DraftState = "LOCAL_DRAFT" | "READY" | "SENT";

export type Draft = {
  id: string;
  entity_type: string;
  entity_id: string;
  operation: string;
  payload_ref: string;
  client_version: string;
  idempotency_key: string;
  state: DraftState;
  queue_item_id?: string;
  created_at: string;
};

export type CacheRow = { operation: string; data_class: string; offline_mode: string; max_age: number };
export type CacheSnapshot = CacheRow & { captured_at: string };

export type SaveRefusal = "OFFLINE_OPERATION_PROHIBITED" | "OPERATION_NOT_OFFERED" | "FIELD_REQUIRED" | "SECRET_LIKE_VALUE" | "QUOTA_EXCEEDED" | "STORAGE_UNAVAILABLE";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("STORAGE_UNAVAILABLE"));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts", { keyPath: "id" });
      if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache", { keyPath: "operation" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error("STORAGE_UNAVAILABLE"));
  });
}

async function run<T>(store: "drafts" | "cache", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(new Error("STORAGE_UNAVAILABLE")); };
    tx.onabort = () => { db.close(); reject(new Error("STORAGE_UNAVAILABLE")); };
  });
}

export async function listDrafts(): Promise<Draft[]> {
  const rows = await run<Draft[]>("drafts", "readonly", (s) => s.getAll());
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function saveDraft(input: { entity_type: string; entity_id: string; operation: string; payload_ref: string; client_version: string }):
  Promise<{ ok: true; draft: Draft } | { ok: false; code: SaveRefusal }> {
  const op = input.operation.trim().toUpperCase();
  // Blocked operations are refused before anything is written, so no blocked item can reach IndexedDB.
  if ((OFFLINE_BLOCKED_OPERATIONS as readonly string[]).includes(op)) return { ok: false, code: "OFFLINE_OPERATION_PROHIBITED" };
  if (!(DRAFT_OPERATIONS as readonly string[]).includes(op)) return { ok: false, code: "OPERATION_NOT_OFFERED" };
  const fields = [input.entity_type, input.entity_id, input.payload_ref, input.client_version].map((v) => v.trim());
  if (!fields[0] || !fields[1]) return { ok: false, code: "FIELD_REQUIRED" };
  if (fields.some((v) => SECRET_LIKE.test(v))) return { ok: false, code: "SECRET_LIKE_VALUE" };
  if (fields[2].length > 200) return { ok: false, code: "FIELD_REQUIRED" };
  try {
    const count = await run<number>("drafts", "readonly", (s) => s.count());
    if (count >= MAX_DRAFTS) return { ok: false, code: "QUOTA_EXCEEDED" };
    const draft: Draft = {
      id: crypto.randomUUID(),
      entity_type: fields[0],
      entity_id: fields[1],
      operation: op,
      payload_ref: fields[2],
      client_version: fields[3],
      idempotency_key: crypto.randomUUID(),
      state: "LOCAL_DRAFT",
      created_at: new Date().toISOString(),
    };
    await run("drafts", "readwrite", (s) => s.put(draft));
    return { ok: true, draft };
  } catch {
    return { ok: false, code: "STORAGE_UNAVAILABLE" };
  }
}

export async function putDraft(d: Draft): Promise<void> {
  await run("drafts", "readwrite", (s) => s.put(d));
}

export async function deleteDraft(id: string): Promise<void> {
  await run("drafts", "readwrite", (s) => s.delete(id));
}

export async function saveCacheSnapshot(rows: CacheRow[]): Promise<void> {
  const captured_at = new Date().toISOString();
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("cache", "readwrite");
    const s = tx.objectStore("cache");
    s.clear();
    for (const r of rows) s.put({ ...r, captured_at } as CacheSnapshot);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(new Error("STORAGE_UNAVAILABLE")); };
    tx.onabort = () => { db.close(); reject(new Error("STORAGE_UNAVAILABLE")); };
  });
}

export async function listCacheSnapshot(): Promise<CacheSnapshot[]> {
  return run<CacheSnapshot[]>("cache", "readonly", (s) => s.getAll());
}

/** Manual wipe of the local cache and drafts on this device (PG-OFF-CACHE, PG-OFF-STATUS). */
export async function wipeLocal(): Promise<void> {
  await run("cache", "readwrite", (s) => s.clear());
  await run("drafts", "readwrite", (s) => s.clear());
}
