"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "@/lib/actions";
import type { Dict } from "@/lib/i18n";

const initial: LoginState = { error: null };

export default function LoginForm({ d }: { d: Dict }) {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form action={action}>
      {state.error && (
        <div className="alert" role="alert">
          {state.error === "missing" ? d.login.missing : state.error === "service" ? "هذا الحساب مخصص للخدمات ولا يسمح بالدخول من المتصفح. · This account is for services and cannot sign in from the browser." : d.login.invalid}
        </div>
      )}
      <div className="field">
        <label htmlFor="email">{d.login.email}</label>
        <input id="email" name="email" type="email" autoComplete="username" required dir="ltr" />
      </div>
      <div className="field">
        <label htmlFor="password">{d.login.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" />
      </div>
      <button className="btn primary" type="submit" disabled={pending} style={{ width: "100%", justifyContent: "center" }}>
        {d.login.submit}
      </button>
    </form>
  );
}
