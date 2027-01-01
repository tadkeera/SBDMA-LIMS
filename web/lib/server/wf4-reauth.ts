// Re-authentication gate for every e-signature route (AT-09). Runs BEFORE the wf_* call, on the server.
// A missing or wrong password gives 401 REAUTH_REQUIRED. A rate-limited sign-in gives 429. The DB re-checks the time.
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail } from "@/lib/server/api";
import { callerEmail, reauthenticate } from "@/lib/server/wf4";

export async function withReauth(
  req: Request, client: SupabaseClient, password: string | undefined, corr: string,
): Promise<{ at: string } | { res: Response }> {
  if (!password) return { res: fail(401, "REAUTH_REQUIRED", "Re-authentication with your account password is required.", corr) };
  const email = await callerEmail(req, client);
  if (!email) return { res: fail(401, "UNAUTHENTICATED", "Sign in required.", corr) };
  const r = await reauthenticate(email, password);
  if (!r.ok) {
    if (r.rateLimited) return { res: fail(429, "RATE_LIMITED", "Too many sign-in attempts. Wait and retry.", corr) };
    return { res: fail(401, "REAUTH_REQUIRED", "Re-authentication with your account password is required.", corr) };
  }
  return { at: r.at };
}
