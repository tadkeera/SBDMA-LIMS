import type { Lang } from "@/lib/i18n";

/** Site timezone (BR-13). Timestamps are stored and exchanged in UTC; the UI shows UTC and the site time. */
export const SITE_TZ = "Asia/Aden";

export function fmtDateTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const loc = lang === "ar" ? "ar-YE-u-nu-latn" : "en-GB";
  const site = new Intl.DateTimeFormat(loc, { timeZone: SITE_TZ, dateStyle: "medium", timeStyle: "short" }).format(d);
  const utc = d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  return `${site} (${utc})`;
}

export function fmtDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-YE-u-nu-latn" : "en-GB", { timeZone: SITE_TZ, dateStyle: "medium" }).format(d);
}

export const nowUtc = () => new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
