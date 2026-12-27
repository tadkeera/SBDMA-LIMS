import { createSupabaseServerClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";

export type SessionUser = {
  authId: string;
  email: string;
  userId: string | null;
  displayName: string;
  roles: string[];
  permissions: string[];
};

/**
 * Resolves the signed-in Supabase Auth user to a row in public.users with roles and permission codes.
 * Returns null when there is no session. Users without a linked row get no roles and no permissions.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supa = await createSupabaseServerClient();
  const { data } = await supa.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const admin = createAdminClient();
  const email = user.email ?? "";
  const { data: row } = await admin
    .from("users")
    .select("id, display_name")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!row) {
    return { authId: user.id, email, userId: null, displayName: email, roles: [], permissions: [] };
  }

  const { data: links } = await admin
    .from("user_roles")
    .select("roles(code)")
    .eq("user_id", row.id);
  const roles = (links ?? [])
    .map((l: { roles: { code: string } | { code: string }[] | null }) =>
      Array.isArray(l.roles) ? l.roles[0]?.code : l.roles?.code,
    )
    .filter((c): c is string => Boolean(c));

  let permissions: string[] = [];
  if (roles.length > 0) {
    const { data: grants } = await admin
      .from("role_permissions")
      .select("roles(code), permissions(code)");
    const set = new Set<string>();
    for (const g of (grants ?? []) as unknown as {
      roles: { code: string } | { code: string }[] | null;
      permissions: { code: string } | { code: string }[] | null;
    }[]) {
      const rc = Array.isArray(g.roles) ? g.roles[0]?.code : g.roles?.code;
      const pc = Array.isArray(g.permissions) ? g.permissions[0]?.code : g.permissions?.code;
      if (rc && pc && roles.includes(rc)) set.add(pc);
    }
    permissions = [...set].sort();
  }

  return {
    authId: user.id,
    email,
    userId: row.id,
    displayName: row.display_name ?? email,
    roles,
    permissions,
  };
}
