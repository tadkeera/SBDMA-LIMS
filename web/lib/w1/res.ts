// Shared types and vocabularies for the M08 reagents and standards screens (Station 3C-4).
// Values come from the DB functions named in each route. Lot statuses and item kinds are PROVISIONAL (DEC-74, GAP-11; F5 lists await lab confirmation, DEC-36).
export type Reagent = { id: string; code: string; name: string; is_active: boolean; version: number; lot_count: number; balance: number };
export type RefStandard = { id: string; code: string; name: string; potency: number | null; is_active: boolean; version: number; lot_count: number; balance: number };
export type LotRow = { lot_id: string; item_id: string; lot_no: string; status: string | null; expires_on: string | null; balance: number };
export type LedgerRow = { id: string; item: string | null; lot_ref: string | null; direction: string | null; type: string | null; quantity: number; reason: string | null; actor: string | null; ts: string | null; reagent_lot_id: string | null; standard_lot_id: string | null; created_at: string };
export type SdsRow = { id: string; title: string; version_label: string | null; status: string | null; content_hash: string | null; reagent_id: string | null; standard_id: string | null; created_at: string };
export type CoaRow = { id: string; title: string; version_label: string | null; content_hash: string | null; standard_id: string | null; created_at: string };

export const LOT_STATUSES = ["Quarantine", "Released", "In_Use", "On_Hold", "Expired", "Depleted", "Disposed"] as const;
export const RELEASABLE_STATUSES = ["Released", "On_Hold", "Quarantine"] as const;
export const ISSUE_DIRECTIONS = ["OUT", "DISPOSE"] as const;
export const EXPIRY_WINDOWS = [7, 30, 60] as const;

export const resLabel = (s: string | null | undefined) => (s ? s.replace(/_/g, " ") : "—");

// Days until expiry from a date string (UTC day). Negative means already expired.
export function daysLeft(expires: string | null): number | null {
  if (!expires) return null;
  const end = Date.parse(expires.length === 10 ? expires + "T00:00:00Z" : expires);
  if (Number.isNaN(end)) return null;
  const todayUtc = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  return Math.floor((end - todayUtc) / 86_400_000);
}

export const RES_NOTE = {
  ar: "قواعد المخزون مؤقتة (GAP-11، PROVISIONAL): الصرف محجوب للدفعات المنتهية أو المحجوزة أو قيد الحجر، ولا يُسمح بالرصيد السالب، وكل حركة تُسجَّل في دفتر إضافي دون حذف. الأدوار المشتقة بانتظار تأكيد المختبر (DEC-36).",
  en: "Stock rules are provisional (GAP-11, PROVISIONAL): issue is blocked for expired, on-hold or quarantined lots, negative balance is refused, and every movement is appended to the ledger without deletion. Derived roles await lab confirmation (DEC-36).",
};
export const SIM_TAG = "SIMULATED-3C4";
