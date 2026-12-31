// PG-RES-ISSUE (M08, 3C-4). Issue (OUT) or dispose (DISPOSE) from a lot. The DB refuses expired, quarantined, on-hold or over-balance issue, and refuses a negative balance.
// ANALYST per-run consumption is NOT implemented here: the RPC accepts INVENTORY_OFFICER or QA_OFFICER only (deferred, see the 3C-4 report).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short } from "@/lib/w1/les";
import { type LotRow, type LedgerRow, resLabel, ISSUE_DIRECTIONS, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/issue");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const [rl, sl, ledger] = await Promise.all([
    apiGet<LotRow[]>("/api/v1/wf3/lots/reagent"),
    apiGet<LotRow[]>("/api/v1/wf3/lots/standard"),
    apiGet<LedgerRow[]>("/api/v1/wf3/inventory-ledger"),
  ]);
  const lots = [...(rl.ok ? rl.data.map((l) => ({ ...l, kind: "reagent" })) : []), ...(sl.ok ? sl.data.map((l) => ({ ...l, kind: "standard" })) : [])];
  const outRows = ledger.ok ? ledger.data.filter((t) => t.direction === "OUT" || t.direction === "DISPOSE") : [];
  const dirOpts = ISSUE_DIRECTIONS.map((d) => ({ value: d, label: d === "OUT" ? T(lang, "صرف", "Issue") : T(lang, "إتلاف (سبب مطلوب)", "Dispose (reason required)") }));
  return (
    <Frame g={g}>
      <Section title={T(lang, "الدفعات القابلة للصرف", "Lots")}>
        {!rl.ok || !sl.ok ? <ErrorState text={T(lang, "تعذر تحميل الدفعات.", "Could not load lots.")} /> : (
          <Table
            head={[T(lang, "النوع", "Kind"), T(lang, "رقم الدفعة", "Lot no"), T(lang, "المعرّف", "Item"), T(lang, "الحالة", "Status"), T(lang, "الرصيد", "Balance"), isInv ? T(lang, "صرف / إتلاف", "Issue / dispose") : ""]}
            rows={lots.map((l) => [
              l.kind === "reagent" ? T(lang, "كاشف", "Reagent") : T(lang, "مادة قياسية", "Standard"),
              <code key="n" dir="ltr">{l.lot_no}</code>, short(l.item_id), resLabel(l.status), String(l.balance),
              isInv ? (
                <ApiForm key={l.lot_id} lang={lang} endpoint={`/api/v1/wf3/lots/${l.kind}/${l.lot_id}/movements`} submitLabel={T(lang, "تسجيل", "Record")} refreshOnSuccess
                  fields={[{ name: "direction", label: T(lang, "نوع الحركة", "Movement"), type: "select", required: true, options: dirOpts },
                           { name: "quantity", label: T(lang, "الكمية", "Quantity"), type: "number", required: true, min: 0 },
                           { name: "reason", label: T(lang, "السبب / المستفيد", "Reason / recipient"), type: "text" }]} />
              ) : null,
            ])}
            empty={T(lang, "لا توجد دفعات بعد.", "No lots yet.")} />
        )}
      </Section>
      <Section title={T(lang, "سجل الصرف والإتلاف", "Issue and disposal log")}>
        {!ledger.ok ? <ErrorState text={T(lang, `تعذر تحميل السجل. (${ledger.code})`, `Could not load the ledger. (${ledger.code})`)} /> : (
          <Table head={[T(lang, "الحركة", "Movement"), T(lang, "البند", "Item"), T(lang, "الدفعة", "Lot"), T(lang, "الكمية", "Quantity"), T(lang, "السبب", "Reason"), T(lang, "الفاعل", "Actor"), T(lang, "الوقت", "Time")]}
            rows={outRows.map((t) => [t.direction ?? "—", t.item ?? "—", t.lot_ref ?? short(t.reagent_lot_id ?? t.standard_lot_id), String(t.quantity), t.reason ?? "—", t.actor ?? "—", t.ts ?? t.created_at])}
            empty={T(lang, "لا توجد حركات صرف بعد.", "No issues yet.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
