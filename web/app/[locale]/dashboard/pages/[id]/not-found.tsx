import { localePath } from "@/lib/paths";
import Link from "next/link";
import { getLang, t } from "@/lib/lang";

export default async function NotFound() {
  const lang = await getLang();
  const d = t(lang).pages;
  return (
    <section className="card">
      <p>{d.notFound}</p>
      <Link href={await localePath("/dashboard/pages")}>← {d.back}</Link>
    </section>
  );
}
