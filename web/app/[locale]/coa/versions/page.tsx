// PG-COA-VERSIONS (M12, 4C-2, DEC-88). Certificate register, detail and PDF download. Never shows a verification key.
import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { type CoaCertificate, UUID_RE } from "@/lib/w4/coa";

const shortDate = (v: string | null) => (v ? v.slice(0, 16).replace("T", " ") : "—");

export default async function Page({ searchParams }: { searchParams: Promise<{ cert?: string }> }) {
  const g = await guard("/coa/versions");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const { cert } = await searchParams;
  const list = await apiGet<CoaCertificate[]>("/api/v1/wf4/coa");
  const detail = cert && UUID_RE.test(cert) ? await apiGet<CoaCertificate>(`/api/v1/wf4/coa/${cert}`) : null;
  const rows = list.ok ? list.data.flatMap((c) => c.versions.map((v) => ({ c, v }))) : [];
  return (
    <Frame g={g}>
      <h1>{T(lang, "سجل شهادات التحليل", "CoA versions")}</h1>
      {!list.ok ? (
        <ErrorState text={T(lang, `تعذر تحميل الشهادات. (${list.code})`, `Could not load certificates. (${list.code})`)} />
      ) : (
        <>
          <Table
            head={[T(lang, "رقم الشهادة", "Certificate no."), T(lang, "الإصدار", "Version"), T(lang, "الحالة", "Status"), T(lang, "تاريخ الإصدار", "Issued"),
              T(lang, "تاريخ الإبطال", "Revoked"), "SHA-256", T(lang, "إجراء", "Action")]}
            rows={rows.map(({ c, v }) => [
              <span dir="ltr" key="n">{c.certificate_no}</span>,
              <span dir="ltr" key="v">{v.version_no}</span>,
              c.status,
              shortDate(v.issued_at),
              shortDate(v.revoked_at),
              <code dir="ltr" key="h">{v.content_hash_prefix ?? "—"}</code>,
              <span key="a">
                <Link href={`/${lang}/coa/versions?cert=${c.certificate_id}`}>{T(lang, "التفاصيل", "Details")}</Link>{" | "}
                <a href={`/api/v1/wf4/coa/${c.certificate_id}/pdf`}>PDF</a>
              </span>,
            ])}
            empty={T(lang, "لا توجد شهادات صادرة.", "No certificates have been issued.")} />
          {cert ? (
            detail?.ok ? (
              <section className="card" aria-label={T(lang, "تفاصيل الشهادة", "Certificate details")}>
                <h2>{T(lang, "تفاصيل الشهادة", "Certificate details")}</h2>
                <p dir="ltr"><strong>{detail.data.certificate_no}</strong> · {detail.data.status}</p>
                <Table
                  head={[T(lang, "الإصدار", "Version"), T(lang, "تاريخ الإصدار", "Issued"), T(lang, "تاريخ الإبطال", "Revoked"), "SHA-256"]}
                  rows={detail.data.versions.map((v) => [
                    <span dir="ltr" key="v">{v.version_no}</span>, shortDate(v.issued_at), shortDate(v.revoked_at),
                    <code dir="ltr" key="h">{v.content_hash_prefix ?? "—"}</code>,
                  ])}
                  empty={T(lang, "لا توجد نسخ.", "No versions.")} />
                <p><a href={`/api/v1/wf4/coa/${detail.data.certificate_id}/pdf`}>{T(lang, "تنزيل النسخة (PDF)", "Download this version (PDF)")}</a></p>
              </section>
            ) : (
              <ErrorState text={T(lang, `تعذر تحميل تفاصيل الشهادة. (${detail?.ok === false ? detail.code : ""})`, `Could not load the certificate. (${detail?.ok === false ? detail.code : ""})`)} />
            )
          ) : null}
        </>
      )}
    </Frame>
  );
}
