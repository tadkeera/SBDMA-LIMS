// PG-STB-STUDIES (M09, 3C-5). Stability studies. QA_OFFICER / DEPT_MANAGER create and activate. Activation sends {} (DEC-74 note).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbStudy, type StbProtocol, type StbBatch, STB_NOTE, stbLabel } from "@/lib/w1/stb";

type Product = { id: string; code: string; name: string };

export default async function Page() {
  const g = await guard("/stb/studies");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = hasRole(user, "QA_OFFICER", "DEPT_MANAGER");
  const [r, protocols, batches, products] = await Promise.all([
    apiGet<StbStudy[]>("/api/v1/wf3/stability/studies"),
    apiGet<StbProtocol[]>("/api/v1/wf3/stability/protocols"),
    apiGet<StbBatch[]>("/api/v1/wf3/stability/batches"),
    apiGet<Product[]>("/api/v1/products"),
  ]);
  return (
    <Frame g={g}>
      <Section title={T(lang, "دراسات الثباتية", "Stability studies")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الدراسات. (${r.code})`, `Could not load studies. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "البروتوكول", "Protocol"), T(lang, "المنتج", "Product"), T(lang, "التشغيلة", "Batch"), T(lang, "الحالة", "Status"), T(lang, "نقاط السحب", "Timepoints"), T(lang, "مسحوبة", "Pulled"), canWrite ? T(lang, "تفعيل", "Activate") : "", T(lang, "التفاصيل", "Details")]}
            rows={r.data.map((s) => [
              <code key="p" dir="ltr">{s.protocol_code ?? "—"}</code>, s.product_code ?? "—", s.batch_no ?? "—", stbLabel(s.status), String(s.timepoint_count), String(s.pulled_count),
              canWrite && s.status === "Planned" ? (
                <ApiForm key="a" lang={lang} endpoint={`/api/v1/wf3/stability/studies/${s.id}/activate`} submitLabel={T(lang, "تفعيل", "Activate")} refreshOnSuccess fields={[]} />
              ) : null,
              <a key="d" href={`/${lang}/stb/timepoints?study=${s.id}`}>{T(lang, "النقاط", "Timepoints")}</a>,
            ])}
            empty={T(lang, "لا توجد دراسات ثباتية بعد.", "No stability studies yet.")} />
        )}
      </Section>
      {canWrite && protocols.ok && batches.ok && products.ok && (
        <Section title={T(lang, "دراسة جديدة", "New study")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/stability/studies" submitLabel={T(lang, "إنشاء", "Create")} refreshOnSuccess
            fields={[
              { name: "protocol_id", label: T(lang, "البروتوكول", "Protocol"), type: "select", required: true, options: protocols.data.filter((p) => p.status === "Approved" || p.status === "Effective").map((p) => ({ value: p.id, label: `${p.protocol_code} · ${p.title}` })) },
              { name: "product_id", label: T(lang, "المنتج", "Product"), type: "select", required: true, options: products.data.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })) },
              { name: "batch_id", label: T(lang, "التشغيلة", "Batch"), type: "select", required: true, options: batches.data.map((b) => ({ value: b.id, label: b.batch_no })) },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
