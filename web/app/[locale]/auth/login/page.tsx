import Link from "next/link";
import LangSwitch from "@/components/LangSwitch";
import { getLang, t } from "@/lib/lang";
import { EnvBanner } from "@/lib/w1/ui";
import LoginForm from "./LoginForm";

// PG-AUTH-LOGIN. Public. Online only. Error text never says whether an account exists (NFR-04).
export default async function LoginPage() {
  const lang = await getLang();
  const d = t(lang);
  return (
    <>
      <EnvBanner lang={lang} />
      <div className="login-wrap">
        <div className="card login-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <strong>{d.appName}</strong>
            <LangSwitch current={lang} />
          </div>
          <h1>{d.login.title}</h1>
          <p className="muted">{d.login.subtitle}</p>
          <LoginForm d={d} />
          <p className="small" style={{ marginTop: "1rem" }}>
            <Link href={`/${lang}/auth/recovery`}>{lang === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}</Link>
          </p>
          <p className="small muted">{lang === "ar" ? "الدخول يتطلب اتصالاً بالخادم." : "Sign-in requires a connection to the server."}</p>
        </div>
      </div>
    </>
  );
}
