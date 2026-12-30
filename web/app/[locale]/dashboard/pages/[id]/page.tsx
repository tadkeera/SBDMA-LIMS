import { localePath } from "@/lib/paths";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import manifest from "@/lib/page-manifest.json";

type PageRow = { id: string; name: string; module: string; route: string; status: string };
const rows = manifest as PageRow[];

export default async function PageDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const { id } = await params;
  const row = rows.find((r) => r.id === id);
  const lang = await getLang();
  const d = t(lang).pages;
  if (!row) notFound();

  return (
    <>
      <div>
        <p>
          <Link href={await localePath("/dashboard/pages")}>← {d.back}</Link>
        </p>
        <h1 dir="ltr">{row.name}</h1>
        <p className="muted" dir="ltr">
          {row.id} · {row.module} · {row.route}
        </p>
      </div>
      <section className="card" data-page-id={row.id}>
        <h2>{d.placeholderTitle}</h2>
        <p>{d.placeholderBody}</p>
        <p>
          {d.status}: <strong>{row.status}</strong>
        </p>
      </section>
    </>
  );
}
