/** Navigation items. `perm` is the permission code needed to see the item (from role_permissions). */
export const NAV = [
  { key: "dashboard", href: "/dashboard", perm: null },
  { key: "samples", href: "/dashboard/samples", perm: "view" },
  { key: "rbac", href: "/dashboard/rbac", perm: "admin" },
] as const;
