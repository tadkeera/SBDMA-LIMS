// Blinding for the analyst view (FR-005, FR-006, BR-15): requester and manufacturer are hidden from ANALYST.
// Applied to every API response and export, not only to the UI.

export const BLINDED_FIELDS = ["requester_id", "requester_name", "requester_code", "manufacturer_id", "manufacturer_name"] as const;

export function isBlindedFor(roles: readonly string[]): boolean {
  // BR-15 blinds the analyst view. Conservative choice: any caller holding ANALYST is blinded, even if
  // they also hold another role. The approved spec does not list an exemption, so none is assumed.
  return roles.includes("ANALYST");
}

export function blindRecord<T extends Record<string, unknown>>(record: T, roles: readonly string[]): T {
  if (!isBlindedFor(roles)) return record;
  const copy: Record<string, unknown> = { ...record };
  for (const f of BLINDED_FIELDS) delete copy[f];
  return copy as T;
}
