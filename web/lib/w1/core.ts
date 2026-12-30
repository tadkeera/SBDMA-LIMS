import { redirect } from "next/navigation";
import { getLang } from "@/lib/lang";
import type { Lang } from "@/lib/i18n";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { W1_PAGES, pageByRoute, type W1Page } from "./pages";

export type Guard =
  | { ok: true; lang: Lang; user: SessionUser | null; page: W1Page }
  | { ok: false; lang: Lang; user: SessionUser; page: W1Page };

/** Page guard: signed-in session (anonymous -> login), then the page's approved role list. */
export async function guard(route: string): Promise<Guard> {
  const page = pageByRoute(route);
  if (!page) throw new Error(`unknown W1 route ${route}`);
  const lang = await getLang();
  const user = await getSessionUser();
  if (!page.public && !user) redirect(`/${lang}/auth/login`);
  if (!user) return { ok: true, lang, user: null, page };
  if (page.roles === "any") return { ok: true, lang, user, page };
  const allowed = page.roles.some((r) => user.roles.includes(r));
  return allowed ? { ok: true, lang, user, page } : { ok: false, lang, user, page };
}

export const hasRole = (user: SessionUser | null, ...roles: string[]) =>
  !!user && roles.some((r) => user.roles.includes(r));

export const isAnalystOnly = (user: SessionUser | null) =>
  hasRole(user, "ANALYST") && !hasRole(user, "RECEPTION_OFFICER", "DEPT_MANAGER", "QA_OFFICER", "LAB_DIRECTOR", "AUDITOR", "TECH_REVIEWER", "AUTH_APPROVER", "SUPER_ADMIN");

/** BR-15 blinding for the analyst view (the same rule the API applies). */
export function blindFor<T extends Record<string, unknown>>(rec: T, user: SessionUser | null): T {
  if (!user || !user.roles.includes("ANALYST")) return rec;
  const copy: Record<string, unknown> = { ...rec };
  for (const f of ["requester_id", "requester_name", "requester_code", "manufacturer_id", "manufacturer_name", "requester_contact"]) delete copy[f];
  return copy as T;
}

export const T = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
export { W1_PAGES };
