import type { SupabaseClient } from "@supabase/supabase-js";

// Option lists for forms. Everything is read under RLS, so a user only sees options they may use.
export async function optionLists(supa: SupabaseClient) {
  const [products, batches, units, locations, conditionCodes, requesters, sites] = await Promise.all([
    supa.from("products").select("id, code, name").order("code").limit(500),
    supa.from("batches").select("id, batch_no, expiry_date, product_id").order("batch_no").limit(500),
    supa.from("units_of_measure").select("id, code, name, is_active").eq("is_active", true).order("code").limit(200),
    supa.from("locations").select("id, code, type, conditions, site_id").order("code").limit(500),
    supa.from("custody_condition_codes").select("code, label_ar, label_en, active").eq("active", true).order("code").limit(100),
    supa.from("requesters").select("id, code, name").order("code").limit(500),
    supa.from("sites").select("id, code, name").order("code").limit(50),
  ]);
  return {
    products: products.data ?? [],
    batches: batches.data ?? [],
    units: units.data ?? [],
    locations: locations.data ?? [],
    conditionCodes: conditionCodes.data ?? [],
    requesters: requesters.data ?? [],
    sites: sites.data ?? [],
    error: [products, batches, units, locations, conditionCodes, requesters, sites].some((r) => r.error),
  };
}

export type Opt = { value: string; label: string };
export const toOpts = <T extends Record<string, unknown>>(rows: T[], value: keyof T, label: (r: T) => string): Opt[] =>
  rows.map((r) => ({ value: String(r[value]), label: label(r) }));

/** Seal values documented in the repo (Seal_Intact, Seal_Broken). The full seal list is open (F5); add values only once the lab approves them. */
export const SEAL_STATUSES: Opt[] = [
  { value: "Seal_Intact", label: "Seal_Intact" },
  { value: "Seal_Broken", label: "Seal_Broken" },
];

export const INTACT = "Seal_Intact";
