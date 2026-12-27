import { createSupabaseServerClient } from "./supabase/server";

export type SessionUser = {
  authId: string;
  email: string;
  userId: string | null;
  displayName: string;
  roles: string[];
  permissions: string[];
};

/**
 * Resolves the signed-in user with the USER's own client. RLS applies:
 * - users: own row only (or every row for SUPER_ADMIN)
 * - my_roles() / my_permissions(): the caller's own codes only (SECURITY DEFINER, migration 0007)
 * No service-role key is used anywhere in the web app.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supa = await createSupabaseServerClient();
  const { data } = await supa.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const email = user.email ?? "";
  const { data: row } = await supa
    .from("users")
    .select("id, display_name")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!row) {
    return { authId: user.id, email, userId: null, displayName: email, roles: [], permissions: [] };
  }

  const [{ data: roles }, { data: permissions }] = await Promise.all([
    supa.rpc("my_roles"),
    supa.rpc("my_permissions"),
  ]);

  return {
    authId: user.id,
    email,
    userId: row.id,
    displayName: row.display_name ?? email,
    roles: ((roles ?? []) as string[]).sort(),
    permissions: ((permissions ?? []) as string[]).sort(),
  };
}
