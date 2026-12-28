// Server-side authorization helpers (BR-10, AT-13, AT-33). The database enforces every write with has_perm();
// these helpers give early, clear responses and never replace the database check.
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Caller = { authUserId: string; permissions: Set<string> };

/** Returns the verified caller (auth.getUser validates the token with Supabase) or null. */
export async function getCaller(): Promise<Caller | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.rpc("my_permissions");
  if (error) return null;
  const perms = new Set<string>((data ?? []) as string[]);
  return { authUserId: user.id, permissions: perms };
}

export function hasPermission(caller: Caller, perm: string): boolean {
  return caller.permissions.has(perm);
}
