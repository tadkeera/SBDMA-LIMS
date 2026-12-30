"use client";

import { useActionState } from "react";
import { changePassword, type PwState } from "@/lib/w1/account-actions";

export default function PasswordForm({ lang }: { lang: "ar" | "en" }) {
  const ar = lang === "ar";
  const [state, action, pending] = useActionState<PwState, FormData>(changePassword, { error: null });
  const msg: Record<string, string> = {
    missing: ar ? "أدخل الحقول الثلاثة." : "Fill in all three fields.",
    mismatch: ar ? "كلمتا المرور الجديدتان غير متطابقتين." : "The new passwords do not match.",
    wrong: ar ? "كلمة المرور الحالية غير صحيحة." : "The current password is incorrect.",
    policy: ar ? "يجب أن تحتوي كلمة المرور على 12 حرفاً على الأقل، وحرف كبير وصغير ورقم." : "Use at least 12 characters, with an upper-case letter, a lower-case letter and a digit.",
    failed: ar ? "تعذر تغيير كلمة المرور. حاول لاحقاً." : "Could not change the password. Try again later.",
  };
  return (
    <form action={action} className="api-form">
      <div className="field"><label htmlFor="current">{ar ? "كلمة المرور الحالية" : "Current password"}</label><input id="current" name="current" type="password" required autoComplete="current-password" dir="ltr" /></div>
      <div className="field"><label htmlFor="next">{ar ? "كلمة المرور الجديدة" : "New password"}</label><input id="next" name="next" type="password" required autoComplete="new-password" dir="ltr" /></div>
      <div className="field"><label htmlFor="confirm">{ar ? "تأكيد كلمة المرور الجديدة" : "Confirm new password"}</label><input id="confirm" name="confirm" type="password" required autoComplete="new-password" dir="ltr" /></div>
      <button className="btn primary" type="submit" disabled={pending}>{pending ? (ar ? "جارٍ التحقق…" : "Checking…") : ar ? "تغيير كلمة المرور" : "Change password"}</button>
      {state.error && <div className="state card alert" role="alert">{msg[state.error]}</div>}
      {state.done && <div className="state card" role="status">{ar ? "تم تغيير كلمة المرور." : "Password changed."}</div>}
    </form>
  );
}
