import { getLang } from "@/lib/lang";
import { EnvBanner } from "@/lib/w1/ui";
import { requestRecovery } from "@/lib/w1/account-actions";

// PG-AUTH-RECOVERY. Public. The response is the same whether or not the e-mail is registered (NFR-04).
export default async function RecoveryPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const lang = await getLang();
  const { sent } = await searchParams;
  const ar = lang === "ar";
  return (
    <>
      <EnvBanner lang={lang} />
      <div className="login-wrap">
        <div className="card login-card">
          <h1>{ar ? "استعادة كلمة المرور" : "Password recovery"}</h1>
          {sent ? (
            <div className="state card" role="status">
              {ar ? "إذا كان البريد مسجلاً فسيصلك رابط الاستعادة." : "If this address is registered, a recovery link will be sent to it."}
            </div>
          ) : (
            <form action={requestRecovery} className="api-form">
              <div className="field">
                <label htmlFor="email">{ar ? "البريد الإلكتروني المسجل" : "Registered e-mail"} *</label>
                <input id="email" name="email" type="email" required dir="ltr" autoComplete="username" />
              </div>
              <button className="btn primary" type="submit">{ar ? "إرسال رابط الاستعادة" : "Send recovery link"}</button>
            </form>
          )}
          <p className="small muted">{ar ? "الاستعادة تحتاج اتصالاً بالخادم." : "Recovery needs a connection to the server."}</p>
        </div>
      </div>
    </>
  );
}
