/**
 * Navigation items. `perm` = permission code required (from my_permissions()).
 * `role` = role code required (from my_roles()). Server pages apply the same rule; RLS is the data-level control.
 */
export type NavItem = { key: string; href: string; perm: string | null; role: string | null; label?: { ar: string; en: string } };

export const NAV: NavItem[] = [
  { key: "dashboard", href: "/dashboard", perm: null, role: null },
  { key: "samples", href: "/dashboard/samples", perm: "view", role: null },
  { key: "pages", href: "/dashboard/pages", perm: null, role: null },
  { key: "labReview", href: "/dashboard/lab-review", perm: null, role: null },
  { key: "rbac", href: "/dashboard/rbac", perm: null, role: "SUPER_ADMIN" },
  { key: "settings", href: "/dashboard/settings", perm: null, role: "SUPER_ADMIN" },
];

/**
 * Locale-prefixed href for a nav item. Nav entries are stored locale-relative (e.g. "/dashboard/samples");
 * this always returns "/{lang}/...". Old unprefixed /dashboard/... URLs are redirected by proxy.ts, never linked.
 */
export function localizedHref(lang: "ar" | "en", href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) throw new Error("nav href must be a relative path");
  return `/${lang}${href}`;
}

export function canSee(item: { perm: string | null; role: string | null }, user: { roles: string[]; permissions: string[] }): boolean {
  if (item.role && !user.roles.includes(item.role)) return false;
  if (item.perm && !user.permissions.includes(item.perm)) return false;
  return true;
}
