// PG-RES-RECEIPT (M08, 3C-4). Receive a new lot with its IN movement in one step (wf_receive_lot, INVENTORY_OFFICER only).
// A standard receipt needs a CoA document id (DB rule). Lots start in Quarantine until QA releases them.
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short } from "@/lib/w1/les";
import { type Reagent, type RefStandard, type CoaRow, type LedgerRow, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/receipt");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const [reag, stds, coas, ledger] = await Promise.all([
    apiGet<Reagent[]>("/api/v1/wf3/reagents"),
    apiGet<RefStandard[]>("/api/v1/wf3/reference-standards"),
    apiGet<CoaRow[]>("/api/v1/wf3/coa"),
    apiGet<LedgerRow[]>("/api/v1/wf3/inventory-ledger"),
  ]);
  const coaOpts = (coas.ok ? coas.data : []).map((c) => ({ value: c.id, label: `${c.title} · ${c.version_label ?? ""}` }));
  const receiptCommon = [
    { name: "lot_no", label: T(lang, "رقم الدفعة", "Lot no"), type: "text" as const, required: true, dir: "ltr" as const },
    { name: "expiry_at", label: T(lang, "تاريخ الانتهاء", "Expiry"), type: "datetime" as const, required: true },
    { name: "quantity", label: T(lang, "الكمية المستلمة", "Quantity received"), type: "number" as const, required: true, min: 0 },
    { name: "reason", label: T(lang, "ملاحظة الاستلام", "Receipt note"), type: "text" as const },
  ];
  const inRows = ledger.ok ? ledger.data.filter((t) => t.direction === "IN") : [];
  return (
    <Frame g={g}>
      {isInv && reag.ok && reag.data.length > 0 && (
        <Section title={T(lang, "استلام كاشف", "Receive a reagent")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/receipts" hidden={{ kind: "reagent" }} submitLabel={T(lang, "تسجيل الاستلام", "Record receipt")} refreshOnSuccess
            fields={[{ name: "item_id", label: T(lang, "الكاشف", "Reagent"), type: "select", required: true, options: reag.data.filter((x) => x.is_active).map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) }, ...receiptCommon]} />
        </Section>
      )}
      {isInv && stds.ok && stds.data.length > 0 && (
        <Section title={T(lang, "استلام مادة قياسية", "Receive a reference standard")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/receipts" hidden={{ kind: "standard" }} submitLabel={T(lang, "تسجيل الاستلام", "Record receipt")} refreshOnSuccess
            fields={[{ name: "item_id", label: T(lang, "المادة القياسية", "Standard"), type: "select", required: true, options: stds.data.filter((x) => x.is_active).map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "coa_document_id", label: T(lang, "شهادة التحليل (إلزامية)", "CoA (required)"), type: "select", required: true, options: coaOpts },
                     ...receiptCommon]} />
        </Section>
      )}
      <Section title={T(lang, "آخر عمليات الاستلام", "Recent receipts")}>
        {!ledger.ok ? <ErrorState text={T(lang, `تعذر تحميل السجل. (${ledger.code})`, `Could not load the ledger. (${ledger.code})`)} /> : (
          <Table head={[T(lang, "البند", "Item"), T(lang, "الدفعة", "Lot"), T(lang, "الكمية", "Quantity"), T(lang, "الفاعل", "Actor"), T(lang, "الوقت", "Time")]}
            rows={inRows.map((t) => [t.item ?? "—", t.lot_ref ?? short(t.reagent_lot_id ?? t.standard_lot_id), String(t.quantity), t.actor ?? "—", t.ts ?? t.created_at])}
            empty={T(lang, "لا توجد عمليات استلام بعد.", "No receipts yet.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
