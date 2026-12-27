"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LANG_COOKIE, type Lang } from "./i18n";
import { createSupabaseServerClient } from "./supabase/server";

export type LoginState = { error: "missing" | "invalid" | null };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "missing" };

  const supa = await createSupabaseServerClient();
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) return { error: "invalid" };
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  const supa = await createSupabaseServerClient();
  await supa.auth.signOut();
  redirect("/login");
}

export async function setLanguage(formData: FormData): Promise<void> {
  const value = String(formData.get("lang") ?? "ar");
  const lang: Lang = value === "en" ? "en" : "ar";
  const store = await cookies();
  store.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
