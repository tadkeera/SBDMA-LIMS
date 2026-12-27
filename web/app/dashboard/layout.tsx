import Link from "next/link";
import { redirect } from "next/navigation";
import LangSwitch from "@/components/LangSwitch";
import { getSessionUser } from "@/lib/session";
import { getLang, t } from "@/lib/lang";
import { NAV } from "@/lib/nav";
import { signOut } from "@/lib/actions";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const lang = await getLang();
  const d = t(lang);
  const items = NAV.filter((i) => i.perm === null || user.permissions.includes(i.perm));

  return (
    <>
      <div className="banner">{d.demoBanner}</div>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            {d.appName}
            <small>{d.shell.simulated}</small>
          </div>
          <nav className="nav" aria-label="main">
            {items.map((i) => (
              <Link key={i.key} href={i.href}>
                {d.nav[i.key]}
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
              <LangSwitch />
              <form action={signOut}>
                <button className="btn" type="submit">
                  {d.shell.signOut}
                </button>
              </form>
            </div>
          </header>
          <div className="content">{children}</div>
        </div>
      </div>
    </>
  );
}
