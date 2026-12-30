"use server";

import { redirect } from "next/navigation";
import { getLang } from "./lang";
import { createSupabaseServerClient } from "./supabase/server";

export type LoginState = { error: "missing" | "invalid" | "service" | null };

/**
 * Browser sign-in. Service identities (AI_SERVICE, e.g. test.ai-service) are used for service tests only
 * and are refused here (DEC-65 item 4). The check runs on the server after the password is verified.
 */
export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const lang = await getLang();
  if (!email || !password) return { error: "missing" };

  const supa = await createSupabaseServerClient();
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) return { error: "invalid" };

  const { data: roles } = await supa.rpc("my_roles");
  if (((roles ?? []) as string[]).includes("AI_SERVICE")) {
    await supa.auth.signOut();
    return { error: "service" };
  }
  redirect(`/${lang}/dashboard`);
}

export async function signOut(): Promise<void> {
  const lang = await getLang();
  const supa = await createSupabaseServerClient();
  await supa.auth.signOut();
  redirect(`/${lang}/auth/login`);
}
