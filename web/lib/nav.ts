/**
 * Navigation items. `perm` = permission code required (from my_permissions()).
 * `role` = role code required (from my_roles()). Server pages check the same rule; RLS is the data-level control.
 */
export const NAV = [
  { key: "dashboard", href: "/dashboard", perm: null, role: null },
  { key: "samples", href: "/dashboard/samples", perm: "view", role: null },
  { key: "pages", href: "/dashboard/pages", perm: null, role: null },
  { key: "rbac", href: "/dashboard/rbac", perm: null, role: "SUPER_ADMIN" },
] as const;

export function canSee(item: (typeof NAV)[number], user: { roles: string[]; permissions: string[] }): boolean {
  if (item.role && !user.roles.includes(item.role)) return false;
  if (item.perm && !user.permissions.includes(item.perm)) return false;
  return true;
}
