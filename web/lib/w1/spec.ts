// Shared helpers for the Station 3C-1 specification pages (M06). Types mirror the wf_list_* JSON in migration 0032.
import type { Lang } from "@/lib/i18n";

export const T = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
export const SPEC_ERR = (lang: Lang, what: string, code: string) =>
  T(lang, `تعذر تحميل ${what} (${code}).`, `Could not load ${what} (${code}).`);

export const SOURCES = ["USP", "BP", "EP", "Ph.Int", "In-House"] as const;
export const COMPARATORS = ["BETWEEN", "GE", "LE", "QUALITATIVE"] as const;

export type Spec = {
  id: string; code: string; source_standard: string | null; scope: string | null; is_active: boolean;
  version_count: number; limit_count: number; latest_approved_label: string | null;
};
export type SpecVersion = {
  id: string; version_label: string; effective_from: string | null; effective_to: string | null;
  approved_by: string | null; is_approved: boolean; limit_count: number;
};
export type Limit = {
  id: string; parameter: string; comparator: string; lower: number | null; upper: number | null;
  qualitative_rule: string | null; unit_id: string | null; unit_code: string | null; unit_name: string | null;
};
export type LimitSet = { version_label: string | null; is_approved: boolean | null; limits: Limit[] };
export type RegLink = {
  id: string; reference_id: string; document_ref: string | null; monograph_ref: string | null;
  section_ref: string | null; approval_status: string; approved_by: string | null; approved_at: string | null;
};
export type Ref = { id: string; document_ref: string | null; monograph_ref: string | null; section_ref: string | null; page_ref: string | null };
export type Unit = { id: string; code: string; name: string | null };

export const todayUtc = () => new Date().toISOString().slice(0, 10);
export const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));
export const limitText = (l: Limit) =>
  l.comparator === "QUALITATIVE" ? (l.qualitative_rule ?? "—")
  : l.comparator === "BETWEEN" ? `${dash(l.lower)} – ${dash(l.upper)}`
  : l.comparator === "GE" ? `≥ ${dash(l.lower)}` : `≤ ${dash(l.upper)}`;
export const COMPARATOR_LABEL = (lang: Lang, c: string) =>
  ({ BETWEEN: T(lang, "نطاق (بين الحدّين)", "Range (between)"), GE: T(lang, "أكبر من أو يساوي", "Greater or equal"),
     LE: T(lang, "أصغر من أو يساوي", "Less or equal"), QUALITATIVE: T(lang, "وصفي", "Qualitative") } as Record<string, string>)[c] ?? c;
