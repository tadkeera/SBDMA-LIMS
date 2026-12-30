"use server";

import { redirect } from "next/navigation";
import { getLang } from "@/lib/lang";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { passwordPolicyOk } from "./password";

export type PwState = { error: "missing" | "mismatch" | "wrong" | "policy" | "failed" | null; done?: boolean };


/** Change password. The current password is re-checked first (re-authentication, BR-10). */
export async function changePassword(_prev: PwState, formData: FormData): Promise<PwState> {
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!current || !next || !confirm) return { error: "missing" };
  if (next !== confirm) return { error: "mismatch" };
  if (!passwordPolicyOk(next)) return { error: "policy" };

  const supa = await createSupabaseServerClient();
  const { data: { user } } = await supa.auth.getUser();
  if (!user?.email) return { error: "failed" };
  const check = await supa.auth.signInWithPassword({ email: user.email, password: current });
  if (check.error) return { error: "wrong" };
  const upd = await supa.auth.updateUser({ password: next });
  if (upd.error) return { error: "failed" };
  return { error: null, done: true };
}

/** End every other session of this account (PG-AUTH-SESSIONS). The current device stays signed in. */
export async function endOtherSessions(): Promise<void> {
  const lang = await getLang();
  const supa = await createSupabaseServerClient();
  await supa.auth.signOut({ scope: "others" });
  redirect(`/${lang}/auth/sessions?ended=1`);
}

/**
 * Password recovery request. Always returns the same generic message, so the form never shows whether
 * an e-mail address is registered (NFR-04). Delivery depends on the auth provider's mail settings.
 */
export async function requestRecovery(formData: FormData): Promise<void> {
  const lang = await getLang();
  const email = String(formData.get("email") ?? "").trim();
  if (email) {
    const supa = await createSupabaseServerClient();
    await supa.auth.resetPasswordForEmail(email);
  }
  redirect(`/${lang}/auth/recovery?sent=1`);
}
