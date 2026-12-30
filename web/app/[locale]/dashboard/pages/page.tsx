import { localePath } from "@/lib/paths";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import manifest from "@/lib/page-manifest.json";

type PageRow = { id: string; name: string; module: string; route: string; status: string };
const rows = manifest as PageRow[];

export default async function PagesIndex() {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const lang = await getLang();
  const d = t(lang).pages;

  return (
    <>
      <div>
        <h1>{d.title}</h1>
        <p className="muted">{d.intro}</p>
        <p className="muted">
          {d.count}: <strong>{rows.length}</strong>
        </p>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{d.id}</th>
              <th>{d.page}</th>
              <th>{d.module}</th>
              <th>{d.route}</th>
              <th>{d.status}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-page-id={r.id}>
                <td dir="ltr">
                  <Link href={`/${lang}/dashboard/pages/${r.id}`}>{r.id}</Link>
                </td>
                <td>{r.name}</td>
                <td dir="ltr">{r.module}</td>
                <td dir="ltr" className="muted">{r.route}</td>
                <td>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
