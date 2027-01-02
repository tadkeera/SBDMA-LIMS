import Link from "next/link";
import { redirect } from "next/navigation";
import LangSwitch from "@/components/LangSwitch";
import { getSessionUser } from "@/lib/session";
import { getLang, t } from "@/lib/lang";
import { NAV, canSee, localizedHref } from "@/lib/nav";
import { MODULES } from "@/lib/modules";
import { SignOutForm } from "@/components/w6/SignOutForm";
import { IS_PRODUCTION } from "@/lib/env-mode";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const lang = await getLang();
  if (!user) redirect(`/${lang}/auth/login`);

  const d = t(lang);
  const items = NAV.filter((i) => canSee(i, user));
  const modules = MODULES.filter((m) => canSee(m, user));

  return (
    <>
      {!IS_PRODUCTION && <div className="banner">{d.demoBanner}</div>}
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            {d.appName}
            {!IS_PRODUCTION && <small>{d.shell.simulated}</small>}
          </div>
          <nav className="nav" aria-label="main">
            {items.map((i) => (
              <Link key={i.key} href={localizedHref(lang, i.href)}>
                {i.label ? (lang === "ar" ? i.label.ar : i.label.en) : d.nav[i.key as keyof typeof d.nav]}
              </Link>
            ))}
            {modules.map((m) => (
              <Link key={m.key} href={`/${lang}/dashboard/m/${m.key}`}>
                {lang === "ar" ? m.ar : m.en}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="who">
              <strong>{user.displayName}</strong>
              <span>
                {d.shell.roles}: {user.roles.length ? user.roles.join(", ") : d.shell.noRoles}
              </span>
            </div>
            <div className="actions">
              <LangSwitch current={lang} />
              <SignOutForm>
                <button className="btn" type="submit">
                  {d.shell.signOut}
                </button>
              </SignOutForm>
            </div>
          </header>
          <div className="content">{children}</div>
        </div>
      </div>
    </>
  );
}
