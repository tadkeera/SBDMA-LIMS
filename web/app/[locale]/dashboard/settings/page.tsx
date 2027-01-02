import { localePath } from "@/lib/paths";
import { IS_PRODUCTION } from "@/lib/env-mode";
import { redirect } from "next/navigation";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import pkg from "../../../../package.json";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const lang = await getLang();
  const d = t(lang);
  if (!user.roles.includes("SUPER_ADMIN")) return <p className="card">{d.rbac.noAccess}</p>;
  const m = d.module;
  const items: [string, string][] = [
    [m.appVersion, pkg.version],
    [m.dataMode, IS_PRODUCTION ? m.dataModeLiveValue : m.dataModeValue],
    [m.backend, m.backendValue],
    [m.serviceKey, m.serviceKeyValue],
    [m.rls, m.rlsValue],
    [m.mfa, m.mfaValue],
  ];
  return (
    <>
      <div>
        <h1>{m.settingsTitle}</h1>
        <p className="muted">{IS_PRODUCTION ? m.settingsIntroLive : m.settingsIntro}</p>
      </div>
      <section className="card">
        <table>
          <tbody>
            {items.map(([k, v]) => (
              <tr key={k}>
                <th style={{ width: "32%" }}>{k}</th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
