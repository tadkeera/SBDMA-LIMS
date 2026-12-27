import { getLang, t } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  const lang = await getLang();
  const d = t(lang);
  return (
    <>
      <div className="banner">{d.demoBanner}</div>
      <div className="login-wrap">
        <div className="card login-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <strong>{d.appName}</strong>
            <LangSwitch />
          </div>
          <h1>{d.login.title}</h1>
          <p className="muted">{d.login.subtitle}</p>
          <LoginForm d={d} />
        </div>
      </div>
    </>
  );
}
