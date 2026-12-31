// PG-RES-SDS (M08, 3C-4). SDS register: metadata and SHA-256 only. The file itself is NOT stored here (no document storage in 3C-4; deferred).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short } from "@/lib/w1/les";
import { type Reagent, type RefStandard, type SdsRow, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/sds");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = hasRole(user, "INVENTORY_OFFICER", "QA_OFFICER");
  const [sds, reag, stds] = await Promise.all([
    apiGet<SdsRow[]>("/api/v1/wf3/sds"),
    apiGet<Reagent[]>("/api/v1/wf3/reagents"),
    apiGet<RefStandard[]>("/api/v1/wf3/reference-standards"),
  ]);
  const itemName = (r: SdsRow) => {
    if (r.reagent_id) return reag.ok ? reag.data.find((x) => x.id === r.reagent_id)?.name ?? short(r.reagent_id) : short(r.reagent_id);
    if (r.standard_id) return stds.ok ? stds.data.find((x) => x.id === r.standard_id)?.name ?? short(r.standard_id) : short(r.standard_id);
    return "—";
  };
  return (
    <Frame g={g}>
      <Section title={T(lang, "صحائف بيانات السلامة", "Safety data sheets")}>
        {!sds.ok ? <ErrorState text={T(lang, `تعذر تحميل السجل. (${sds.code})`, `Could not load the register. (${sds.code})`)} /> : (
          <Table head={[T(lang, "العنوان", "Title"), T(lang, "المادة", "Item"), T(lang, "الإصدار", "Version"), T(lang, "الحالة", "Status"), T(lang, "البصمة SHA-256", "SHA-256")]}
            rows={sds.data.map((s) => [s.title, itemName(s), s.version_label ?? "—", s.status ?? "—", <code key="h" dir="ltr">{s.content_hash ? s.content_hash.slice(0, 12) + "…" : "—"}</code>])}
            empty={T(lang, "لا توجد صحائف سلامة مسجلة بعد.", "No SDS records yet.")} />
        )}
      </Section>
      {canWrite && reag.ok && stds.ok && (
        <Section title={T(lang, "تسجيل إصدار SDS", "Record an SDS version")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/sds" hidden={{ kind: "reagent" }} submitLabel={T(lang, "تسجيل (للكاشف)", "Record (reagent)")} refreshOnSuccess
            fields={[{ name: "item_id", label: T(lang, "الكاشف", "Reagent"), type: "select", required: true, options: reag.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "title", label: T(lang, "العنوان", "Title"), type: "text", required: true },
                     { name: "version_label", label: T(lang, "رقم الإصدار", "Version label"), type: "text", required: true },
                     { name: "content_hash", label: T(lang, "بصمة SHA-256 (64 حرف)", "SHA-256 (64 hex)"), type: "text", required: true, dir: "ltr" }]} />
          <ApiForm lang={lang} endpoint="/api/v1/wf3/sds" hidden={{ kind: "standard" }} submitLabel={T(lang, "تسجيل (للمادة القياسية)", "Record (standard)")} refreshOnSuccess
            fields={[{ name: "item_id", label: T(lang, "المادة القياسية", "Standard"), type: "select", required: true, options: stds.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "title", label: T(lang, "العنوان", "Title"), type: "text", required: true },
                     { name: "version_label", label: T(lang, "رقم الإصدار", "Version label"), type: "text", required: true },
                     { name: "content_hash", label: T(lang, "بصمة SHA-256 (64 حرف)", "SHA-256 (64 hex)"), type: "text", required: true, dir: "ltr" }]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
